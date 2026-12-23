import { ActionError, defineAction } from "astro:actions";
import { z } from "astro/zod";

import { site } from "../data/site";

/**
 * The /contact form posts here, and this emails the message to CONTACT_TO
 * through ZeptoMail's HTTP API. The API key never leaves the server: the browser
 * posts same-origin to the action, and only the action talks to ZeptoMail.
 */

const DELIVERY_FAILED = `Sorry — something went wrong on our end and your message wasn't sent. Please try again, or email ${site.email}.`;

const contactSchema = z.object({
	name: z
		.string({ error: "Please enter your name." })
		.min(1, "Please enter your name.")
		.max(255, "Please keep your name to 255 characters or fewer."),
	email: z
		.email({ error: "Please enter a valid email address." })
		.max(255, "Please keep your email address to 255 characters or fewer."),
	message: z
		.string({ error: "Please enter a message." })
		.min(1, "Please enter a message.")
		.max(10000, "Please keep your message to 10,000 characters or fewer."),
});

export type ContactValues = { name: string; email: string; message: string };

export type ContactResult =
	| { ok: true }
	| { ok: false; errors: Record<string, string[]>; values: ContactValues };

/** Trimmed string for `key`, or `""` when the field was absent or a file upload. */
function field(formData: FormData, key: string): string {
	const value = formData.get(key);
	return typeof value === "string" ? value.trim() : "";
}

export const server = {
	contact: defineAction({
		accept: "form",
		// No input schema: the handler takes the raw FormData so that a failed
		// submission can hand the visitor's answers back to the page to re-render.
		handler: async (formData: FormData): Promise<ContactResult> => {
			// The honeypot. A human never sees this input, so anything in it is a bot.
			// Answer exactly as for a genuine message so the bot learns nothing.
			if (field(formData, "bot-field") !== "") {
				return { ok: true };
			}

			const values: ContactValues = {
				name: field(formData, "name"),
				email: field(formData, "email"),
				message: field(formData, "message"),
			};

			const parsed = contactSchema.safeParse(values);
			if (!parsed.success) {
				return { ok: false, errors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>, values };
			}

			// The console shows the token as `Zoho-enczapikey <token>`. Accept it pasted either way:
			// ZeptoMail answers a doubled prefix with an empty-bodied 500.
			const token = import.meta.env.ZEPTOMAIL_TOKEN?.trim().replace(/^(?:Zoho-enczapikey\s+)+/i, "");
			const to = import.meta.env.CONTACT_TO;
			const from = import.meta.env.CONTACT_FROM;
			if (!token || !to || !from) {
				console.error("[contact] ZEPTOMAIL_TOKEN, CONTACT_TO or CONTACT_FROM is not set; message not sent.");
				throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: DELIVERY_FAILED });
			}

			const { name, email, message } = parsed.data;
			let response: Response;
			try {
				response = await fetch("https://api.zeptomail.com/v1.1/email", {
					method: "POST",
					headers: {
						Authorization: `Zoho-enczapikey ${token}`,
						"Content-Type": "application/json; charset=utf-8",
						Accept: "application/json",
					},
					body: JSON.stringify({
						from: { address: from, name: site.name },
						// `to` wraps each recipient in `email_address`; `reply_to` is flat. Not a typo.
						to: [{ email_address: { address: to } }],
						reply_to: [{ address: email, name }],
						subject: `Website message from ${name}`,
						textbody: `Name: ${name}\nEmail: ${email}\n\n${message}`,
					}),
					signal: AbortSignal.timeout(10_000),
				});
			} catch (error) {
				console.error("[contact] Could not reach ZeptoMail:", error);
				throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: DELIVERY_FAILED });
			}

			if (!response.ok) {
				console.error(`[contact] ZeptoMail answered ${response.status}:`, await response.text());
				throw new ActionError({ code: "INTERNAL_SERVER_ERROR", message: DELIVERY_FAILED });
			}

			return { ok: true };
		},
	}),
};
