export type EyeShape =
  | 'open'        // standard filled circle
  | 'closed'      // gentle arc curving downward (˘)
  | 'wink'        // same shape as closed — used on one eye while other is open
  | 'wide'        // enlarged circle (startled)
  | 'squint'      // tiny circle (suspicious/tired)
  | 'sleepy'      // half-circle, upper half occluded by a drooping eyelid rect
  | 'star'        // 4-point star (delighted)
  | 'heart'       // heart bezier (love)
  | 'spiral'      // two-turn swirl path (dizzy)
  | 'teardrop'    // circle + small bottom teardrop extension (about to cry)
  | 'annoyed'     // circle with flat straight upper eyelid bar overlay
  | 'looking_up'; // circle offset upward within the eye socket

export type MouthShape =
  | 'neutral'         // flat horizontal line
  | 'smile'           // gentle upward arc
  | 'big_smile'       // wide arc + white-filled teeth rect below arc
  | 'grin'            // very wide arc, no teeth gap
  | 'frown'           // downward arc
  | 'deep_frown'      // deeper downward arc
  | 'pout'            // small downward protrusion
  | 'open_o'          // filled white circle (surprised)
  | 'open_triangle'   // upward-pointing filled triangle (gasping/amazed)
  | 'open_wide'       // tall filled rect + teeth line (shouting)
  | 'smirk'           // asymmetric — right corner raised
  | 'shy_smile'       // small arc offset slightly off-center
  | 'tongue_out'      // smile arc + small rounded tongue oval below
  | 'zip'             // dashed horizontal line (sealed lips, zip-it)
  | 'wavy'            // sinusoidal line (uncertain/meh)
  | 'cat'             // upward W-shape (cat-like contentment)
  | 'tremble';        // small downward arc + two vertical worry marks above

export type ActionPreset =
  | 'hi' | 'happy' | 'big_happy' | 'sad' | 'deep_sad'
  | 'surprised' | 'wink' | 'sleepy' | 'love' | 'thinking'
  | 'excited' | 'shy' | 'worried' | 'dizzy' | 'sitting'
  | 'amazed' | 'cat' | 'meh' | 'zip' | 'shouting' | 'looking_up';

export type GazeDirection = 'left' | 'right' | 'up' | 'down' | 'center' | 'default';

export interface PennyProps {
  size?: number;
  color?: string;
  leftEye?: EyeShape;
  rightEye?: EyeShape;
  mouth?: MouthShape;
  blush?: boolean;
  gaze?: GazeDirection;
  action?: ActionPreset;
  className?: string;
  style?: React.CSSProperties;
}
