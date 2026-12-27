export interface MemoryFrameConfig {
  id: string;
  side: 'left' | 'right';
  z: number;
  width: number;
  height: number;
  title: string;
  caption: string;
  theme:
    | 'selfie'
    | 'coffee'
    | 'moonlight'
    | 'chaos'
    | 'sunset'
    | 'umbrella'
    | 'picnic'
    | 'lanterns';
  /** Optional URL or data URL overriding the illustrated placeholder */
  imageUrl?: string;
}

export interface LetterConfig {
  organization: string;
  issueNumber: string;
  eyebrow: string;
  heading: string;
  salutation: string;
  paragraphs: string[];
  signOff: string;
  signature: string;
}

export interface QuestionConfig {
  prompt: string;
  noSteps: string[];
  yesHeading: string;
  yesSubtext: string;
  continueLabel: string;
}

export interface MuseumConfig {
  cutsceneLines: {
    offering: string;
    receiving: string;
    standing: string;
  };
  doorwayTitle: string;
  memories: MemoryFrameConfig[];
  question: QuestionConfig;
  letter: LetterConfig;
  whatsappGreeting: string;
  whatsappHint: string;
}

export const DEFAULT_MUSEUM_CONFIG: MuseumConfig = {
  cutsceneLines: {
    offering: 'I got you something...',
    receiving: 'Just for you.',
    standing: 'For you, always. ♡',
  },
  doorwayTitle: 'Forever Starts Here',
  memories: [
    {
      id: 'frame-l1',
      side: 'left',
      z: -1.5,
      width: 4.8,
      height: 3.2,
      title: 'Us, Close Up',
      caption: 'My favorite place in the whole world is right next to you.',
      theme: 'selfie',
    },
    {
      id: 'frame-l2',
      side: 'left',
      z: 4.8,
      width: 2.7,
      height: 3.6,
      title: 'Where It Started',
      caption: 'One conversation turned into my favorite chapters.',
      theme: 'coffee',
    },
    {
      id: 'frame-l3',
      side: 'left',
      z: -12.0,
      width: 3.0,
      height: 4.0,
      title: 'Partners in Chaos',
      caption: "Every little adventure becomes a story when I'm with you.",
      theme: 'chaos',
    },
    {
      id: 'frame-l4',
      side: 'left',
      z: -22.5,
      width: 2.7,
      height: 3.6,
      title: 'Quiet Afternoons',
      caption: 'Little laughs, iced coffee, and nowhere else we needed to be.',
      theme: 'picnic',
    },
    {
      id: 'frame-r1',
      side: 'right',
      z: 3.8,
      width: 2.7,
      height: 3.6,
      title: 'Golden Hour',
      caption: 'Every sunset looks softer when I see it through your eyes.',
      theme: 'sunset',
    },
    {
      id: 'frame-r2',
      side: 'right',
      z: -5.5,
      width: 2.7,
      height: 3.6,
      title: 'Little Moments',
      caption: 'Three snapshots of my favorite smile in the entire world.',
      theme: 'umbrella',
    },
    {
      id: 'frame-r3',
      side: 'right',
      z: -14.5,
      width: 2.7,
      height: 3.6,
      title: 'Late Night Walks',
      caption: 'Even silence feels warm under the evening lights with you.',
      theme: 'moonlight',
    },
    {
      id: 'frame-r4',
      side: 'right',
      z: -23.0,
      width: 2.7,
      height: 3.6,
      title: 'In Every Lifetime',
      caption: 'A thousand wishes, and every single one still leads to you.',
      theme: 'lanterns',
    },
  ],
  question: {
    prompt: 'Do you love me? ❤️',
    noSteps: [
      'Wait... are you sure? 🥺',
      "nah that's not right...",
      'try again 😭',
      'be serious...',
      "okay now you're just playing...",
      'okay last chance...',
    ],
    yesHeading: 'I love you more! ♡',
    yesSubtext: 'Every little moment, every lifetime.',
    continueLabel: 'CONTINUE',
  },
  letter: {
    organization: 'THE MUSEUM OF US',
    issueNumber: 'PRIVATE CORRESPONDENCE · NO. 01',
    eyebrow: 'A LITTLE PIECE OF FOREVER',
    heading: 'To my favorite person.',
    salutation: 'My love,',
    paragraphs: [
      'If I could keep one thing from this world, it would be the feeling of being with you. The little laughs, the quiet moments, the way even an ordinary day becomes a memory when you are there.',
      'This museum is not just a collection of pictures. It is a reminder of everything I treasure about us, and everything I still hope we get to experience together.',
      'No matter where life takes us, I hope we never stop choosing each other.',
      'In every lifetime, I would find my way back to you.',
    ],
    signOff: 'Always yours, ♡',
    signature: 'With all my love',
  },
  whatsappGreeting: 'Happy birthday!! 🎂❤️',
  whatsappHint: 'Open when alone',
};

const STORAGE_KEY = 'museum_of_us_config_v2';

export function loadMuseumConfig(): MuseumConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_MUSEUM_CONFIG);
    const parsed = JSON.parse(raw) as Partial<MuseumConfig>;
    return {
      ...DEFAULT_MUSEUM_CONFIG,
      ...parsed,
      cutsceneLines: {
        ...DEFAULT_MUSEUM_CONFIG.cutsceneLines,
        ...(parsed.cutsceneLines ?? {}),
      },
      question: {
        ...DEFAULT_MUSEUM_CONFIG.question,
        ...(parsed.question ?? {}),
      },
      letter: {
        ...DEFAULT_MUSEUM_CONFIG.letter,
        ...(parsed.letter ?? {}),
      },
      memories: DEFAULT_MUSEUM_CONFIG.memories.map((defMem) => {
        const saved = parsed.memories?.find((m) => m.id === defMem.id);
        return saved
          ? {
              ...defMem,
              title: saved.title ?? defMem.title,
              caption: saved.caption ?? defMem.caption,
              imageUrl: saved.imageUrl ?? defMem.imageUrl,
            }
          : { ...defMem };
      }),
    };
  } catch {
    return structuredClone(DEFAULT_MUSEUM_CONFIG);
  }
}

export function saveMuseumConfig(config: MuseumConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetMuseumConfig(): MuseumConfig {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_MUSEUM_CONFIG);
}
