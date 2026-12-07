export type PitchSession = {
  index: number | null;
  recommended: number;
  completed: number[];
  replay: number;
};

export const initialSession: PitchSession = {
  index: null,
  recommended: 0,
  completed: [],
  replay: 0,
};

type Action =
  | { type: 'open'; index: number }
  | { type: 'home'; complete?: boolean; previous?: boolean }
  | { type: 'replay' };

export function pitchSession(
  state: PitchSession,
  action: Action
): PitchSession {
  switch (action.type) {
    case 'open':
      return { ...state, index: action.index };
    case 'replay':
      return { ...state, replay: state.replay + 1 };
    case 'home': {
      if (state.index === null) return state;
      const { index } = state;
      const completed =
        action.complete && !state.completed.includes(index)
          ? [...state.completed, index]
          : state.completed;
      const next =
        completed.length === 10
          ? 0
          : state.completed.includes(index) || action.complete
          ? Array.from(
              { length: 10 },
              (_, offset) => (index + offset + 1) % 10
            ).find((i) => !completed.includes(i)) ?? 0
          : index;
      return {
        ...state,
        index: null,
        completed,
        recommended: action.previous ? Math.max(0, index - 1) : next,
      };
    }
  }
}
