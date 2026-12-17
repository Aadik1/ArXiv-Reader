import type { Paper } from './types.ts';

const mk = (id: string, title: string, abstract: string, cats: string[], authors: string[], d: string): Paper => ({
	id, title, abstract, authors, categories: cats, published: d,
	pdf: `https://arxiv.org/pdf/${id}`, url: `https://arxiv.org/abs/${id}`
});

/** Placeholder papers, shown only when arXiv cannot be reached. */
export const SAMPLE: Paper[] = [
	mk('0000.00001', 'Electron-phonon coupling in nanoscale transistors from NEGF',
		'We study dissipative transport using the non-equilibrium Green\'s function formalism with self-consistent electron-phonon coupling in quasi-one-dimensional channels.',
		['cond-mat.mes-hall'], ['A. Author', 'B. Writer'], '2026-12-16T09:00:00Z'),
	mk('0000.00002', 'Density functional theory benchmarks for 2D heterostructures',
		'A pure DFT survey of band alignment in van der Waals heterostructures using several exchange-correlation functionals.',
		['cond-mat.mes-hall'], ['C. Scholar'], '2026-12-16T10:30:00Z'),
	mk('0000.00003', 'Error-corrected logical qubits with a surface code on superconducting hardware',
		'We demonstrate repeated rounds of stabiliser measurement and report logical error suppression with increasing code distance.',
		['quant-ph'], ['D. Physicist', 'E. Engineer', 'F. Theorist'], '2026-12-16T11:15:00Z')
];
