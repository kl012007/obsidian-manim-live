// Wanim matches Python keywords to parameters by name, but some of its parameters are not
// spelled as in Manim, so those keywords were silently ignored (`move_to(p, aligned_edge=DOWN)`).
// `function_modified` is how the compiler spells Python's `function`, a reserved word in JS.
const about = ["about_point", "about_edge"];
const NAMES = {
  Mobject: {
    move_to: ["point_or_mobject", "aligned_edge", "coor_mask"],
    set_x: ["x", "direction"],
    set_y: ["y", "direction"],
    set_z: ["z", "direction"],
    replace: ["mobject", "dim_to_match", "stretch"],
    match_color: ["mobject"],
    match_points: ["mobject", "copy_submobjects"],
    match_updaters: ["mobject"],
    generate_target: ["use_deepcopy"],
    remove_updater: ["update_function"],
    apply_function: ["function_modified", ...about],
    apply_function_to_position: ["function_modified"],
    apply_function_to_submobject_positions: ["function_modified"],
    rescale_to_fit: ["length", "dim", "stretch", ...about, "kwargs"],
    scale_to_fit_width: ["width", ...about, "kwargs"],
    scale_to_fit_height: ["height", ...about, "kwargs"],
    scale_to_fit_depth: ["depth", ...about, "kwargs"],
    stretch_to_fit_width: ["width", ...about, "kwargs"],
    stretch_to_fit_height: ["height", ...about, "kwargs"],
    stretch_to_fit_depth: ["depth", ...about, "kwargs"],
  },
  VMobject: {
    set_color: ["color", "family"],
    append_points: ["new_points"],
    get_nth_curve_points: ["n"],
    get_nth_curve_function: ["n"],
    get_nth_curve_function_with_length: ["n", "sample_points"],
    pointwise_become_partial: ["vmobject", "a", "b"],
  },
  PMobject: { sort_points: ["function_modified"] },
  Table: { scale: ["scale_factor", "scale_stroke", ...about] },
  MathTex: {
    set_opacity_by_tex: ["tex", "opacity", "remaining_opacity", "kwargs"],
    set_color_by_tex_to_color_map: ["texs_to_color_map", "kwargs"],
  },
  BulletedList: { fade_all_but: ["index_or_string", "opacity"] },
  DecimalNumber: { set_value: ["number", "options"] },
  ManimColor: { to_hex: ["with_alpha"], invert: ["with_alpha"] },
  LinearTransformationScene: {
    apply_function: ["function_modified", "added_anims", "kwargs"],
    apply_nonlinear_transformation: ["function_modified", "kwargs"],
  },
};

export function nameArguments(wanim) {
  for (const [cls, methods] of Object.entries(NAMES)) {
    for (const [name, args] of Object.entries(methods)) {
      const own = Object.getOwnPropertyDescriptor(wanim[cls].prototype, name)?.value;
      if (own) own.__argnames__ = args;
    }
  }
}
