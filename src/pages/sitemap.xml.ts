import type { APIRoute } from "astro";
import { nav } from "../data/site";
import { testimonies } from "../data/testimonies";

export const GET: APIRoute = ({ site }) => {
	const paths = [...nav.map(({ href }) => href), ...testimonies.map(({ slug }) => `/testimony/${slug}`)];
	const urls = paths.map((path) => `\t<url><loc>${new URL(path, site)}</loc></url>`).join("\n");

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
		{ headers: { "Content-Type": "application/xml" } },
	);
};
