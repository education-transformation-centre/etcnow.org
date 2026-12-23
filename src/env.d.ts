interface ImportMetaEnv {
	/** ZeptoMail "Send Mail" token for contact-form delivery. Server-side only. */
	readonly ZEPTOMAIL_TOKEN: string | undefined;
	/** Inbox that receives contact-form messages. Server-side only. */
	readonly CONTACT_TO: string | undefined;
	/** Sender address for contact-form messages; its domain must be verified in ZeptoMail. */
	readonly CONTACT_FROM: string | undefined;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
