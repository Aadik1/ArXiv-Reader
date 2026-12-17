# ArXiv Reader

A calm, elegant daily reader for arXiv: ranked papers, built-in PDF reading and personal reading projects.

## Develop

```sh
npm install
npm run dev
```

Papers are fetched by `/api/papers` (cached, one arXiv request per category set) and ranked in the browser with BM25.
