export interface Paper {
	id: string; // arXiv id without version, e.g. 2412.01234
	title: string;
	abstract: string;
	authors: string[];
	categories: string[];
	published: string; // ISO
	pdf: string;
	url: string;
}
