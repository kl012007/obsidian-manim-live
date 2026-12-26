// Mistakes in published packages that stop a documented feature from working under real Python
// too. Each is an exact replacement, so a release that fixes the mistake is left alone.
const REPAIRS = {
  // manim-ml 0.0.24: the forward pass of a pooling layer.
  "manim_ml/neural_network/layers/convolutional_2d_to_max_pooling_2d.py": [
    ["axis=manim_ml.three_d_config.rotation_axis", "axis=manim_ml.config.three_d_config.rotation_axis"],
  ],
  // manim-automata 0.2.14: ManimAutomaton(json_template=...).
  "manim_automata/mobjects/manim_automaton.py": [
    [`            self.automaton = FiniteStateAutomaton(json_template==json_template)
            self.construct_manim_states()
            self.construct_manim_transitions()
`, "            self.construct_from_json(json_template)\n"],
  ],
};

export function repair(path, source) {
  const list = Object.prototype.hasOwnProperty.call(REPAIRS, path) ? REPAIRS[path] : [];
  return list.reduce((text, [from, to]) => text.replace(from, () => to), source);
}
