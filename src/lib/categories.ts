export interface Category {
	id: string;
	name: string;
}
export interface Group {
	group: string;
	items: Category[];
}

const c = (id: string, name: string): Category => ({ id, name });

/** arXiv subject classes, grouped as on arxiv.org/category_taxonomy. */
export const CATEGORY_GROUPS: Group[] = [
	{
		group: 'Condensed Matter',
		items: [
			c('cond-mat.mes-hall', 'Mesoscale and Nanoscale Physics'),
			c('cond-mat.mtrl-sci', 'Materials Science'),
			c('cond-mat.str-el', 'Strongly Correlated Electrons'),
			c('cond-mat.supr-con', 'Superconductivity'),
			c('cond-mat.stat-mech', 'Statistical Mechanics'),
			c('cond-mat.soft', 'Soft Condensed Matter'),
			c('cond-mat.dis-nn', 'Disordered Systems and Neural Networks'),
			c('cond-mat.quant-gas', 'Quantum Gases'),
			c('cond-mat.other', 'Other Condensed Matter')
		]
	},
	{
		group: 'Quantum and General Physics',
		items: [
			c('quant-ph', 'Quantum Physics'),
			c('physics.comp-ph', 'Computational Physics'),
			c('physics.app-ph', 'Applied Physics'),
			c('physics.optics', 'Optics'),
			c('physics.atom-ph', 'Atomic Physics'),
			c('physics.chem-ph', 'Chemical Physics'),
			c('physics.flu-dyn', 'Fluid Dynamics'),
			c('physics.bio-ph', 'Biological Physics'),
			c('physics.data-an', 'Data Analysis, Statistics and Probability'),
			c('physics.ins-det', 'Instrumentation and Detectors'),
			c('physics.plasm-ph', 'Plasma Physics'),
			c('physics.soc-ph', 'Physics and Society'),
			c('physics.gen-ph', 'General Physics'),
			c('physics.acc-ph', 'Accelerator Physics'),
			c('physics.ao-ph', 'Atmospheric and Oceanic Physics'),
			c('physics.geo-ph', 'Geophysics'),
			c('physics.hist-ph', 'History and Philosophy of Physics'),
			c('physics.ed-ph', 'Physics Education'),
			c('physics.class-ph', 'Classical Physics'),
			c('physics.space-ph', 'Space Physics'),
			c('physics.med-ph', 'Medical Physics'),
			c('physics.atm-clus', 'Atomic and Molecular Clusters'),
			c('physics.pop-ph', 'Popular Physics')
		]
	},
	{
		group: 'Astrophysics',
		items: [
			c('astro-ph.GA', 'Astrophysics of Galaxies'),
			c('astro-ph.CO', 'Cosmology and Nongalactic Astrophysics'),
			c('astro-ph.EP', 'Earth and Planetary Astrophysics'),
			c('astro-ph.HE', 'High Energy Astrophysical Phenomena'),
			c('astro-ph.IM', 'Instrumentation and Methods'),
			c('astro-ph.SR', 'Solar and Stellar Astrophysics')
		]
	},
	{
		group: 'High Energy, Nuclear and Gravity',
		items: [
			c('hep-th', 'High Energy Physics, Theory'),
			c('hep-ph', 'High Energy Physics, Phenomenology'),
			c('hep-ex', 'High Energy Physics, Experiment'),
			c('hep-lat', 'High Energy Physics, Lattice'),
			c('gr-qc', 'General Relativity and Quantum Cosmology'),
			c('nucl-th', 'Nuclear Theory'),
			c('nucl-ex', 'Nuclear Experiment'),
			c('math-ph', 'Mathematical Physics'),
			c('nlin.CD', 'Chaotic Dynamics'),
			c('nlin.SI', 'Exactly Solvable and Integrable Systems'),
			c('nlin.PS', 'Pattern Formation and Solitons'),
			c('nlin.AO', 'Adaptation and Self-Organizing Systems')
		]
	},
	{
		group: 'Computer Science',
		items: [
			c('cs.LG', 'Machine Learning'),
			c('cs.AI', 'Artificial Intelligence'),
			c('cs.CL', 'Computation and Language'),
			c('cs.CV', 'Computer Vision and Pattern Recognition'),
			c('cs.RO', 'Robotics'),
			c('cs.NE', 'Neural and Evolutionary Computing'),
			c('cs.CR', 'Cryptography and Security'),
			c('cs.DS', 'Data Structures and Algorithms'),
			c('cs.CC', 'Computational Complexity'),
			c('cs.IT', 'Information Theory'),
			c('cs.SE', 'Software Engineering'),
			c('cs.DC', 'Distributed, Parallel, and Cluster Computing'),
			c('cs.AR', 'Hardware Architecture'),
			c('cs.ET', 'Emerging Technologies'),
			c('cs.HC', 'Human-Computer Interaction'),
			c('cs.IR', 'Information Retrieval'),
			c('cs.DB', 'Databases'),
			c('cs.PL', 'Programming Languages'),
			c('cs.SY', 'Systems and Control'),
			c('cs.CE', 'Computational Engineering, Finance, and Science'),
			c('cs.NA', 'Numerical Analysis'),
			c('cs.MA', 'Multiagent Systems'),
			c('cs.GT', 'Computer Science and Game Theory'),
			c('cs.CY', 'Computers and Society'),
			c('cs.SI', 'Social and Information Networks'),
			c('cs.LO', 'Logic in Computer Science'),
			c('cs.GR', 'Graphics'),
			c('cs.SD', 'Sound'),
			c('cs.MM', 'Multimedia')
		]
	},
	{
		group: 'Mathematics and Statistics',
		items: [
			c('math.AP', 'Analysis of PDEs'),
			c('math.NA', 'Numerical Analysis'),
			c('math.PR', 'Probability'),
			c('math.OC', 'Optimization and Control'),
			c('math.DS', 'Dynamical Systems'),
			c('math.CO', 'Combinatorics'),
			c('math.AG', 'Algebraic Geometry'),
			c('math.NT', 'Number Theory'),
			c('math.FA', 'Functional Analysis'),
			c('math.ST', 'Statistics Theory'),
			c('math.MP', 'Mathematical Physics'),
			c('math.QA', 'Quantum Algebra'),
			c('math.OA', 'Operator Algebras'),
			c('math.SP', 'Spectral Theory'),
			c('math.DG', 'Differential Geometry'),
			c('math.GT', 'Geometric Topology'),
			c('stat.ML', 'Statistics: Machine Learning'),
			c('stat.ME', 'Statistics: Methodology'),
			c('stat.AP', 'Statistics: Applications'),
			c('stat.CO', 'Statistics: Computation')
		]
	},
	{
		group: 'Biology, Finance, Engineering and Economics',
		items: [
			c('q-bio.BM', 'Biomolecules'),
			c('q-bio.NC', 'Neurons and Cognition'),
			c('q-bio.QM', 'Quantitative Methods'),
			c('q-bio.PE', 'Populations and Evolution'),
			c('q-bio.GN', 'Genomics'),
			c('q-fin.ST', 'Statistical Finance'),
			c('q-fin.CP', 'Computational Finance'),
			c('q-fin.PM', 'Portfolio Management'),
			c('q-fin.TR', 'Trading and Market Microstructure'),
			c('eess.SP', 'Signal Processing'),
			c('eess.SY', 'Systems and Control'),
			c('eess.IV', 'Image and Video Processing'),
			c('eess.AS', 'Audio and Speech Processing'),
			c('econ.EM', 'Econometrics'),
			c('econ.GN', 'General Economics'),
			c('econ.TH', 'Theoretical Economics')
		]
	}
];

export const ALL_CATEGORIES: Category[] = CATEGORY_GROUPS.flatMap((g) => g.items);
export const nameOf = (id: string) => ALL_CATEGORIES.find((x) => x.id === id)?.name ?? id;
