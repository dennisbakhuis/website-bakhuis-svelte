/**
 * The CV, once. Every job, study, project, skill and paper is written down here a single time,
 * with its own telling for each of the two versions of /cv: where it stands, how much room it
 * gets and what it says. Facts (titles, dates, links) belong to the entry and cannot differ
 * between the versions; an entry that a version leaves out has to say why. The page shows one
 * version, or both side by side along one line of years.
 */

export const CV_VIEWS = ['business', 'academia'] as const;
export type CvView = (typeof CV_VIEWS)[number];

/** What the page shows: one version, or the two next to each other. */
export const CV_MODES = ['business', 'both', 'academia'] as const;
export type CvMode = (typeof CV_MODES)[number];
export const DEFAULT_CV_MODE: CvMode = 'business';

export const cvModeLabel: Record<CvMode, string> = {
  business: 'Business',
  both: 'Both',
  academia: 'Academia',
};
export const cvReaderLabel: Record<CvView, string> = {
  business: 'For business',
  academia: 'For academia',
};

export function viewsOf(mode: CvMode): CvView[] {
  return mode === 'both' ? [...CV_VIEWS] : [mode];
}

export type SectionId =
  | 'years'
  | 'work'
  | 'research'
  | 'education'
  | 'publications'
  | 'teaching'
  | 'skills'
  | 'projects'
  | 'languages'
  | 'interests';

export type Telling =
  | {
      weight: 'full' | 'short';
      section: SectionId;
      /** Place within the section, lowest first. */
      order: number;
      text?: string;
      /** A few questions set apart, with the sentence that leads to them. */
      questions?: { lead: string; items: string[] };
      /** Named parts of the work, each with a sentence or two. */
      strands?: { title: string; text: string }[];
      points?: string[];
      closing?: string;
    }
  | { weight: 'out'; why: string };

/** `only`: a detail that just one version shows. */
export type CvDetail = { label: string; value: string; href?: string; only?: CvView };
export type CvLink = { label: string; href: string; external?: boolean };

export type CvEntry = {
  id: string;
  kind: 'job' | 'study' | 'project';
  title: string;
  org?: string;
  place?: string;
  /** Without years the entry stands on the page undated, and not on the time strip. */
  from?: number;
  /** `null` is still going on; the same year as `from` is a stay within one year. */
  to?: number | null;
  details?: CvDetail[];
  links?: CvLink[];
  tellings: Record<CvView, Telling>;
};

const UT_GROUP = 'Physics of Fluids, University of Twente';

export const cvEntries: CvEntry[] = [
  {
    id: 'tennet',
    kind: 'job',
    title: 'AI & Emerging Technology Expert',
    org: 'TenneT, Emerging Technologies',
    place: 'Arnhem',
    from: 2022,
    to: null,
    tellings: {
      business: {
        weight: 'full',
        section: 'work',
        order: 1,
        text: 'I came to TenneT in 2022 to teach computers to read documents, when ChatGPT did not exist yet. Now I work on where AI should go in a company that runs a high-voltage grid.',
        questions: {
          lead: 'I help set the direction for agentic AI, systems that work out the steps of a task by themselves. Most of my time goes there. Our team built a few prototypes, and building them turned out to be the quick part. The slow part is three questions.',
          items: ['What may an agent change by itself?', 'Who is responsible?', 'Can you undo it?'],
        },
        strands: [
          {
            title: 'AI Gateway',
            text: 'One central and controlled way for applications to use language models, with a chat interface on top of it. I pitched the idea and pushed it until it was there.',
          },
          {
            title: 'Technology scouting',
            text: 'With the regional grid operators I work on one shared way to scout new technology. I helped set up a technology radar for it.',
          },
          {
            title: 'Innovation process',
            text: 'I help shape the route from a first idea to something people use.',
          },
          {
            title: 'Document AI',
            text: 'Where I started. I built the pipeline that reads and checks documents, with models I trained and fine-tuned.',
          },
        ],
        closing: 'I also contribute to AI governance, the EU AI Act and AI literacy.',
      },
      academia: {
        weight: 'short',
        section: 'work',
        order: 1,
        text: 'I work on where AI should go in a company that runs a high-voltage grid, mostly on agentic AI. The open questions are close to research: what an agent may change by itself, and how you find out whether you can trust its results. I came in to work on language models that read documents.',
      },
    },
  },
  {
    id: 'ecare',
    kind: 'job',
    title: 'Lead Data Scientist',
    org: 'Ecare',
    place: 'Enschede',
    from: 2020,
    to: 2022,
    details: [{ label: 'Team', value: 'Six data professionals' }],
    tellings: {
      business: {
        weight: 'full',
        section: 'work',
        order: 2,
        text: 'Ecare builds software for electronic health records, and care workers write millions of reports in it every month. I led and mentored the team that gets value out of those texts.',
        points: [
          'Built the analytics platform from scratch, with Apache Airflow, Azure Functions and Azure Event Hubs (Kafka).',
          'Made models from first idea to production, together with product owners and clients.',
          'Removed personal details from sensitive texts, recognised medicines and conditions in them, and forecast the demand for care and the workload of care institutions.',
          'Ran and monitored every model and Airflow DAG on Kubernetes.',
        ],
      },
      academia: {
        weight: 'short',
        section: 'work',
        order: 2,
        text: 'Language models for electronic health records: de-identification, recognising and linking medicines and conditions, and forecasts of the demand for care.',
      },
    },
  },
  {
    id: 'belastingdienst',
    kind: 'job',
    title: 'Data Scientist',
    org: 'Belastingdienst (Dutch Tax Administration), Datafundamenten & Analytics',
    place: 'Utrecht',
    from: 2019,
    to: 2020,
    tellings: {
      business: {
        weight: 'full',
        section: 'work',
        order: 3,
        text: 'In agile teams I made models that detect large international fraud, such as missing trader and carousel VAT fraud.',
        points: [
          'Set up ETL processes with Teradata and SAS that bring together data from hundreds of sources.',
          'Built models in Python that point out missing traders in large trading networks, with graph analysis in NetworkX.',
        ],
      },
      academia: {
        weight: 'short',
        section: 'work',
        order: 3,
        text: 'Models and graph analysis to find missing traders in large trading networks, for the detection of international VAT fraud.',
      },
    },
  },
  {
    id: 'postdoc',
    kind: 'job',
    title: 'Postdoctoral researcher',
    org: UT_GROUP,
    place: 'Enschede',
    from: 2019,
    to: 2019,
    tellings: {
      business: {
        weight: 'short',
        section: 'work',
        order: 4,
        text: 'Research on emulsions and rough surfaces. I built a measurement setup with a reproducible image processing pipeline in Python, and coached new PhD candidates.',
      },
      academia: {
        weight: 'full',
        section: 'research',
        order: 1,
        text: 'I continued the work on multiphase flow, now with a focus on rough surfaces and emulsions.',
        points: [
          'Developed an experimental setup to measure droplet sizes systematically.',
          'Set up a reproducible image processing pipeline for it in Python.',
          'Guided new PhD candidates in designing experiments, analysing data and reporting.',
        ],
      },
    },
  },
  {
    id: 'phd-research',
    kind: 'job',
    title: 'PhD candidate',
    org: UT_GROUP,
    place: 'Enschede',
    from: 2015,
    to: 2019,
    details: [{ label: 'Team', value: 'Up to ten people per project' }],
    tellings: {
      business: {
        weight: 'short',
        section: 'work',
        order: 5,
        text: 'I ran several research projects. The measurements, with dynamic torque and high-speed imaging, gave large datasets that I analysed in Python.',
      },
      academia: {
        weight: 'full',
        section: 'research',
        order: 2,
        text: 'I ran several experimental projects on turbulent flow with bubbles, particles and rough walls.',
        points: [
          'Measured with dynamic torque and high-speed imaging.',
          'Built up large datasets and analysed them with the scientific Python stack.',
          'Presented the results at conferences and published them in 13 journal papers.',
          'The research was picked up by a national newspaper and several blogs.',
        ],
      },
    },
  },
  {
    id: 'micronit',
    kind: 'job',
    title: 'R&D design engineer',
    org: 'Micronit Microfluidics',
    place: 'Enschede',
    from: 2011,
    to: 2015,
    tellings: {
      business: {
        weight: 'short',
        section: 'work',
        order: 6,
        text: 'I designed lab-on-a-chip systems in CAD, within the limits of microfabrication. I worked out the requirements and the specification with the customer and verified the result with them. Most projects also needed tooling and packaging around the chip.',
      },
      academia: {
        weight: 'short',
        section: 'work',
        order: 4,
        text: 'Design of lab-on-a-chip systems in CAD, with the tooling and the packaging around the chip.',
      },
    },
  },
  {
    id: 'phd',
    kind: 'study',
    title: 'PhD in fluid dynamics',
    org: 'University of Twente',
    from: 2015,
    to: 2019,
    details: [
      {
        label: 'Thesis',
        value: 'Multiphase wall-bounded turbulence',
        href: 'https://research.utwente.nl/en/publications/multiphase-wall-bounded-turbulence',
      },
      {
        label: 'Supervisors',
        value: 'Sander Huisman, Chao Sun and Detlef Lohse',
        only: 'academia',
      },
    ],
    tellings: {
      business: { weight: 'short', section: 'education', order: 1 },
      academia: { weight: 'full', section: 'education', order: 1 },
    },
  },
  {
    id: 'msc',
    kind: 'study',
    title: 'MSc in applied physics',
    org: 'University of Twente',
    from: 2011,
    to: 2014,
    details: [
      {
        label: 'Thesis',
        value: 'Direct numerical simulations of turbulent convection with patterned boundaries',
        only: 'academia',
      },
      { label: 'Supervisors', value: 'Rodolfo Ostilla-Mónico and Detlef Lohse', only: 'academia' },
    ],
    tellings: {
      business: { weight: 'short', section: 'education', order: 2 },
      academia: {
        weight: 'full',
        section: 'education',
        order: 2,
        text: 'The code was highly parallel and ran on hundreds of cores of the SURFsara cluster.',
      },
    },
  },
  {
    id: 'bsc',
    kind: 'study',
    title: 'BSc in engineering physics',
    org: 'Saxion University of Applied Sciences',
    from: 2007,
    to: 2011,
    tellings: {
      business: { weight: 'short', section: 'education', order: 3 },
      academia: {
        weight: 'short',
        section: 'education',
        order: 3,
        text: 'Mostly experiments and data processing, in close collaboration with industry.',
      },
    },
  },
  {
    id: 'bed',
    kind: 'study',
    title: 'BEd, primary school teacher',
    org: 'Pabo Edith Stein',
    tellings: {
      business: { weight: 'short', section: 'education', order: 4 },
      academia: {
        weight: 'full',
        section: 'teaching',
        order: 1,
        text: 'A teaching degree with a broad range of subjects, and the skills to teach them.',
      },
    },
  },
  {
    id: 'ovenbird',
    kind: 'project',
    title: 'ovenbird',
    from: 2026,
    to: 2026,
    links: [
      {
        label: 'ovenbird on GitHub',
        href: 'https://github.com/dennisbakhuis/ovenbird',
        external: true,
      },
    ],
    tellings: {
      business: {
        weight: 'full',
        section: 'projects',
        order: 1,
        text: 'An open-source controller for heat pumps. Once a minute it decides which water temperature the pump should run on, and it tells you why in plain language.',
      },
      academia: {
        weight: 'short',
        section: 'projects',
        order: 1,
        text: 'An open-source controller for heat pumps. It records every decision with its inputs, so each one can be replayed.',
      },
    },
  },
  {
    id: 'divelog',
    kind: 'project',
    title: 'divelog',
    from: 2026,
    to: 2026,
    links: [
      {
        label: 'divelog on GitHub',
        href: 'https://github.com/dennisbakhuis/divelog',
        external: true,
      },
      { label: 'My dive log', href: '/dive' },
    ],
    tellings: {
      business: {
        weight: 'full',
        section: 'projects',
        order: 2,
        text: 'The dive log on this site, as open source. A SvelteKit front end, a Python server and self-hosted vector maps.',
      },
      academia: {
        weight: 'short',
        section: 'projects',
        order: 2,
        text: 'The dive log on this site, as open source, with real dive computer profiles and hand-traced maps.',
      },
    },
  },
  {
    id: 'pigeonxt',
    kind: 'project',
    title: 'pigeonXT',
    from: 2020,
    to: 2020,
    links: [
      {
        label: 'pigeonXT on GitHub',
        href: 'https://github.com/dennisbakhuis/pigeonXT',
        external: true,
      },
    ],
    tellings: {
      business: {
        weight: 'short',
        section: 'projects',
        order: 3,
        text: 'A Jupyter widget to label text and images quickly, with the keyboard.',
      },
      academia: {
        weight: 'short',
        section: 'projects',
        order: 3,
        text: 'A Jupyter widget to annotate text and images quickly, with the keyboard.',
      },
    },
  },
  {
    id: 'python-series',
    kind: 'project',
    title: 'Python 10 Minutes a Day',
    from: 2020,
    to: 2020,
    links: [
      {
        label: 'The series on Towards Data Science',
        href: 'https://towardsdatascience.com/tagged/python-10-minutes-a-day',
        external: true,
      },
    ],
    tellings: {
      business: {
        weight: 'short',
        section: 'projects',
        order: 4,
        text: 'A series of 25 articles that teaches Python from zero, ten minutes at a time.',
      },
      academia: {
        weight: 'full',
        section: 'teaching',
        order: 2,
        text: 'A written course of 25 parts that takes readers from zero to comfortable Python, ten minutes at a time.',
      },
    },
  },
];

export const cvSections: Record<CvView, { id: SectionId; title: string; intro?: string }[]> = {
  business: [
    { id: 'work', title: 'Work' },
    { id: 'skills', title: 'What I work with' },
    { id: 'projects', title: 'Things I build' },
    { id: 'education', title: 'Education' },
    { id: 'publications', title: 'Publications' },
    { id: 'languages', title: 'Languages' },
    { id: 'interests', title: 'Outside work' },
  ],
  academia: [
    { id: 'research', title: 'Research' },
    { id: 'education', title: 'Education' },
    { id: 'publications', title: 'Publications' },
    {
      id: 'teaching',
      title: 'Teaching',
      intro:
        'I trained as a primary school teacher, and teaching keeps coming back. I guided new PhD candidates as a postdoc, mentored a team of six at Ecare and worked on AI literacy at TenneT.',
    },
    { id: 'skills', title: 'Methods' },
    { id: 'work', title: 'Work outside academia' },
    { id: 'projects', title: 'Open source' },
    { id: 'languages', title: 'Languages' },
    { id: 'interests', title: 'Outside work' },
  ],
};

/** The sections of the two versions side by side: one line of years, then what has no years. */
export const cvBothSections: { id: SectionId; title: string }[] = [
  { id: 'years', title: 'Work and education' },
  { id: 'projects', title: 'Side projects' },
  { id: 'skills', title: 'Skills and methods' },
  { id: 'publications', title: 'Publications' },
  { id: 'languages', title: 'Languages' },
  { id: 'interests', title: 'Outside work' },
];

/** The line under the name. */
export const cvRole: Record<CvView, string> = {
  business: 'AI & Emerging Technology Expert at TenneT',
  academia: 'Experimental physicist, now working on AI',
};

export const cvProfile: Record<CvView, string[]> = {
  business: [
    'I work on AI and new technology at TenneT, the grid operator. I like to find out early what a technology can really do, by building something with it, and then do the slow work of getting it used.',
    'I have a PhD in fluid dynamics and more than 15 years of scientific Python behind me. Before TenneT I led a team of six at Ecare, where we built language models for healthcare.',
  ],
  academia: [
    'I am an experimental physicist who moved into data science. My research was about turbulence with more in it than water: bubbles, rigid spheres and fibres, emulsions and rough walls, mostly in Taylor-Couette flow.',
    'I have also worked on the numerical side, with highly parallel simulations of turbulent convection and a finite-volume solver for nonlinear partial differential equations. I now work on AI at TenneT.',
  ],
};

type SkillGroups = { id: string; title: string }[];

export const cvSkillGroups = {
  business: [
    { id: 'ai', title: 'AI and language' },
    { id: 'innovation', title: 'Innovation and people' },
    { id: 'building', title: 'Building and running it' },
  ],
  academia: [
    { id: 'experiment', title: 'Experiments' },
    { id: 'simulation', title: 'Simulation' },
    { id: 'analysis', title: 'Data analysis' },
    { id: 'learning', title: 'Machine learning' },
  ],
} as const satisfies Record<CvView, SkillGroups>;

type GroupOf<V extends CvView> = (typeof cvSkillGroups)[V][number]['id'];
export type CvSkill = {
  name: string;
  /** The group it stands in; missing is left out of that version. */
  business?: GroupOf<'business'>;
  academia?: GroupOf<'academia'>;
};

export const cvSkills: CvSkill[] = [
  { name: 'Generative and agentic AI', business: 'ai', academia: 'learning' },
  { name: 'Large language models and fine-tuning', business: 'ai', academia: 'learning' },
  { name: 'RAG', business: 'ai', academia: 'learning' },
  { name: 'OCR and document AI', business: 'ai', academia: 'learning' },
  { name: 'Entity recognition and linking', business: 'ai', academia: 'learning' },
  { name: 'De-identification', business: 'ai' },
  { name: 'Transformers', academia: 'learning' },

  { name: 'Technology scouting', business: 'innovation' },
  { name: 'AI governance and the EU AI Act', business: 'innovation' },
  { name: 'Leadership and mentoring', business: 'innovation' },
  { name: 'Stakeholder management', business: 'innovation' },
  { name: 'Data storytelling', business: 'innovation' },

  { name: 'Python', business: 'building', academia: 'analysis' },
  { name: 'Azure (Azure ML, Functions, Event Hubs)', business: 'building' },
  { name: 'Kubernetes', business: 'building' },
  { name: 'Model validation and reproducibility', business: 'building', academia: 'analysis' },

  { name: 'NumPy', academia: 'analysis' },
  { name: 'SciPy', academia: 'analysis' },
  { name: 'Pandas', academia: 'analysis' },
  { name: 'Matplotlib', academia: 'analysis' },
  { name: 'HDF5', academia: 'analysis' },
  { name: 'Matlab', academia: 'analysis' },
  { name: 'LaTeX', academia: 'analysis' },
  { name: 'Forecasting', academia: 'analysis' },
  { name: 'Optimisation', academia: 'analysis' },
  { name: 'Signal analysis', academia: 'analysis' },
  { name: 'Graph analysis', academia: 'analysis' },
  { name: 'Git', academia: 'analysis' },

  { name: 'High-speed imaging', academia: 'experiment' },
  { name: 'Dynamic torque measurements', academia: 'experiment' },
  { name: 'Image processing', academia: 'experiment' },
  { name: 'Droplet sizing', academia: 'experiment' },
  { name: 'Design of experiments', academia: 'experiment' },

  { name: 'C++', academia: 'simulation' },
  { name: 'Fortran', academia: 'simulation' },
  { name: 'Direct numerical simulation', academia: 'simulation' },
  { name: 'Finite-volume methods', academia: 'simulation' },
  { name: 'Parallel computing', academia: 'simulation' },
  { name: 'Linux', academia: 'simulation' },

  { name: 'scikit-learn', academia: 'learning' },
  { name: 'PyTorch', academia: 'learning' },
  { name: 'TensorFlow', academia: 'learning' },
  { name: 'Keras', academia: 'learning' },
];

export const cvLanguages: { name: string; level: string }[] = [
  { name: 'Dutch', level: 'Native' },
  { name: 'English', level: 'C2 in listening and reading, C1 in speaking and writing' },
  { name: 'German', level: 'C1 in listening, reading and speaking, B1 in writing' },
];

export const cvInterests =
  'I dive, and I am trained in cave and mixed gas diving. I also explore dry caves, mostly in Belgium and the north of France. Next to that I run, do CrossFit a few times a week, walk in the mountains for days, brew beer and cook long dinners for friends.';

/** Dennis's name as it stands in the author lists. */
export const CV_AUTHOR = 'D. Bakhuis';

export type CvPaper = {
  title: string;
  authors: string[];
  journal: string;
  /** Volume and pages or article number. */
  ref: string;
  year: number;
  /** The journal's page; missing where there is only the arXiv version to link to. */
  href?: string;
  arxiv: string;
  openAccess?: boolean;
  note?: string;
};

const JFM = 'Journal of Fluid Mechanics';
const JFM_URL = 'https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article';

/** Newest first. */
export const cvPapers: CvPaper[] = [
  {
    title: 'Catastrophic phase inversion in high-Reynolds number turbulent Taylor–Couette flow',
    authors: [
      CV_AUTHOR,
      'R. Ezeta',
      'P.A. Bullee',
      'A. Marin',
      'D. Lohse',
      'C. Sun',
      'S.G. Huisman',
    ],
    journal: 'Physical Review Letters',
    ref: '126, 064501',
    year: 2021,
    arxiv: '2010.03200',
  },
  {
    title:
      'Double maxima of angular momentum transport in small gap η=0.91 Taylor–Couette turbulence',
    authors: [
      'R. Ezeta',
      'F. Sacco',
      CV_AUTHOR,
      'S.G. Huisman',
      'R. Ostilla-Mónico',
      'R. Verzicco',
      'C. Sun',
      'D. Lohse',
    ],
    journal: JFM,
    ref: '900, A23',
    year: 2020,
    href: `${JFM_URL}/double-maxima-of-angular-momentum-transport-in-small-gap-eta-091-taylorcouette-turbulence/1F82C5B7D125875882F9B40CC751732A`,
    arxiv: '2006.03528',
    openAccess: true,
  },
  {
    title:
      'Effect of axially varying sandpaper roughness on bubbly drag reduction in Taylor–Couette turbulence',
    authors: [
      'P.A. Bullee',
      CV_AUTHOR,
      'R. Ezeta',
      'S.G. Huisman',
      'C. Sun',
      'R.G.H. Lammertink',
      'D. Lohse',
    ],
    journal: 'International Journal of Multiphase Flow',
    ref: '132, 103434',
    year: 2020,
    href: 'https://www.sciencedirect.com/science/article/pii/S0301932220305437',
    arxiv: '2006.01930',
    openAccess: true,
  },
  {
    title: 'Bubbly drag reduction using a hydrophobic inner cylinder in Taylor–Couette turbulence',
    authors: [
      'P.A. Bullee',
      'R.A. Verschoof',
      CV_AUTHOR,
      'S.G. Huisman',
      'C. Sun',
      'R.G.H. Lammertink',
      'D. Lohse',
    ],
    journal: JFM,
    ref: '883, A61',
    year: 2020,
    href: `${JFM_URL}/bubbly-drag-reduction-using-a-hydrophobic-inner-cylinder-in-taylorcouette-turbulence/4B4F711389EB755866F5396187B46FC4`,
    arxiv: '2006.08412',
    openAccess: true,
  },
  {
    title:
      'Controlling secondary flow in Taylor–Couette turbulence through spanwise-varying roughness',
    authors: [
      CV_AUTHOR,
      'R. Ezeta',
      'P. Berghout',
      'P.A. Bullee',
      'N.C. Tai',
      'D. Chung',
      'R. Verzicco',
      'D. Lohse',
      'S.G. Huisman',
      'C. Sun',
    ],
    journal: JFM,
    ref: '883, A15',
    year: 2020,
    href: `${JFM_URL}/controlling-secondary-flow-in-taylorcouette-turbulence-through-spanwisevarying-roughness/DCF4A879135975A0994C769F6F4EF7BE`,
    arxiv: '1905.06788',
    openAccess: true,
  },
  {
    title: 'Drag reduction in boiling Taylor–Couette turbulence',
    authors: ['R. Ezeta', CV_AUTHOR, 'S.G. Huisman', 'C. Sun', 'D. Lohse'],
    journal: JFM,
    ref: '881, 104–118',
    year: 2019,
    href: `${JFM_URL}/drag-reduction-in-boiling-taylorcouette-turbulence/831DB36E6219480ED4BFFCB52BCD4F54`,
    arxiv: '1909.03944',
    openAccess: true,
  },
  {
    title: 'Statistics of rigid fibers in strongly sheared turbulence',
    authors: [
      CV_AUTHOR,
      'V. Mathai',
      'R.A. Verschoof',
      'R. Ezeta',
      'D. Lohse',
      'S.G. Huisman',
      'C. Sun',
    ],
    journal: 'Physical Review Fluids',
    ref: '4, 072301(R)',
    year: 2019,
    href: 'https://journals.aps.org/prfluids/abstract/10.1103/PhysRevFluids.4.072301',
    arxiv: '1908.07850',
    note: "Editors' suggestion",
  },
  {
    title: 'The influence of wall roughness on bubble drag reduction in Taylor–Couette turbulence',
    authors: ['R.A. Verschoof', CV_AUTHOR, 'P.A. Bullee', 'S.G. Huisman', 'C. Sun', 'D. Lohse'],
    journal: JFM,
    ref: '851, 436–446',
    year: 2018,
    href: `${JFM_URL}/influence-of-wall-roughness-on-bubble-drag-reduction-in-taylorcouette-turbulence/4FC141BD1F514844C449ABA61551478B`,
    arxiv: '1804.02749',
    openAccess: true,
  },
  {
    title:
      'Finite-sized rigid spheres in turbulent Taylor–Couette flow: effect on the overall drag',
    authors: [CV_AUTHOR, 'R.A. Verschoof', 'V. Mathai', 'S.G. Huisman', 'D. Lohse', 'C. Sun'],
    journal: JFM,
    ref: '850, 246–261',
    year: 2018,
    href: `${JFM_URL}/finitesized-rigid-spheres-in-turbulent-taylorcouette-flow-effect-on-the-overall-drag/F5711D08AE9BD758D3EA6D16C1B3B3D0`,
    arxiv: '1712.02591',
    openAccess: true,
  },
  {
    title: 'Wall roughness induces asymptotic ultimate turbulence',
    authors: [
      'X. Zhu',
      'R.A. Verschoof',
      CV_AUTHOR,
      'S.G. Huisman',
      'R. Verzicco',
      'C. Sun',
      'D. Lohse',
    ],
    journal: 'Nature Physics',
    ref: '14, 417–423',
    year: 2018,
    href: 'https://www.nature.com/articles/s41567-017-0026-3',
    arxiv: '1802.04356',
  },
  {
    title: 'Air cavities at the inner cylinder of turbulent Taylor–Couette flow',
    authors: ['R.A. Verschoof', CV_AUTHOR, 'P.A. Bullee', 'S.G. Huisman', 'C. Sun', 'D. Lohse'],
    journal: 'International Journal of Multiphase Flow',
    ref: '105, 264–273',
    year: 2018,
    href: 'https://www.sciencedirect.com/science/article/abs/pii/S0301932217309503',
    arxiv: '1712.02221',
  },
  {
    title: 'Rough-wall turbulent Taylor–Couette flow: The effect of the rib height',
    authors: [
      'R.A. Verschoof',
      'X. Zhu',
      CV_AUTHOR,
      'S.G. Huisman',
      'R. Verzicco',
      'C. Sun',
      'D. Lohse',
    ],
    journal: 'European Physical Journal E',
    ref: '41, 125',
    year: 2018,
    href: 'https://link.springer.com/article/10.1140/epje/i2018-11736-2',
    arxiv: '1805.00955',
    openAccess: true,
  },
  {
    title:
      'Mixed insulating and conducting thermal boundary conditions in Rayleigh–Bénard convection',
    authors: [CV_AUTHOR, 'R. Ostilla-Mónico', 'E.P. van der Poel', 'R. Verzicco', 'D. Lohse'],
    journal: JFM,
    ref: '835, 491–511',
    year: 2018,
    href: `${JFM_URL}/mixed-insulating-and-conducting-thermal-boundary-conditions-in-rayleighbenard-convection/BE6B1738E0575AF7DF468CC9FDA96106`,
    arxiv: '1702.06782',
    openAccess: true,
  },
];

export function isFirstAuthor(paper: CvPaper): boolean {
  return paper.authors[0] === CV_AUTHOR;
}

/** The version asked for in the address; anything unknown is the default. */
export function cvModeFrom(params: URLSearchParams): CvMode {
  const asked = params.get('view');
  return CV_MODES.find((mode) => mode === asked) ?? DEFAULT_CV_MODE;
}

export function cvHref(mode: CvMode): string {
  return mode === DEFAULT_CV_MODE ? '/cv' : `/cv?view=${mode}`;
}

export type Told = Exclude<Telling, { weight: 'out' }> & { details: CvDetail[] };

/** What one version says about an entry, with the details that version shows. */
export function toldIn(entry: CvEntry, view: CvView): Told | null {
  const telling = entry.tellings[view];
  if (telling.weight === 'out') return null;
  const details = (entry.details ?? []).filter(({ only }) => !only || only === view);
  return { ...telling, details };
}

/** Whether a version has anything to add to the title, the employer and the years. */
export function saysMore(told: Told): boolean {
  return Boolean(
    told.details.length ||
    told.text ||
    told.questions ||
    told.strands?.length ||
    told.points?.length ||
    told.closing,
  );
}

/** The entries of one section, in the order of the view. */
export function entriesIn(view: CvView, section: SectionId): CvEntry[] {
  return cvEntries
    .flatMap((entry) => {
      const telling = entry.tellings[view];
      if (telling.weight === 'out' || telling.section !== section) return [];
      return [{ order: telling.order, entry }];
    })
    .sort((a, b) => a.order - b.order)
    .map(({ entry }) => entry);
}

/** Every job and study on one line of years, the newest first and the undated last. */
export function yearsLine(): CvEntry[] {
  const end = ({ from, to }: CvEntry) => (from === undefined ? -Infinity : (to ?? Infinity));
  return cvEntries
    .filter((entry) => entry.kind !== 'project')
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        end(b.entry) - end(a.entry) ||
        (b.entry.from ?? 0) - (a.entry.from ?? 0) ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);
}

export type CvSection = { id: SectionId; title: string; intro?: string; entries: CvEntry[] };

/** The page from top to bottom: the sections of the mode, each with its entries. */
export function sectionsOf(mode: CvMode): CvSection[] {
  if (mode !== 'both')
    return cvSections[mode].map((section) => ({
      ...section,
      entries: entriesIn(mode, section.id),
    }));
  const projects = cvEntries.filter((entry) => entry.kind === 'project');
  const entries: Partial<Record<SectionId, CvEntry[]>> = { years: yearsLine(), projects };
  return cvBothSections.map((section) => ({ ...section, entries: entries[section.id] ?? [] }));
}

export function skillsIn(view: CvView): { title: string; names: string[] }[] {
  return cvSkillGroups[view].map((group) => ({
    title: group.title,
    names: cvSkills.filter((skill) => skill[view] === group.id).map((skill) => skill.name),
  }));
}

export function yearsOf({ from, to }: Pick<CvEntry, 'from' | 'to'>): string {
  if (from === undefined || to === undefined) return '';
  if (to === null) return `${from}–now`;
  return from === to ? `${from}` : `${from}–${to}`;
}
