// "New Task": pick a project and the agent, model and effort for the
// coordinator and its workers, then start the coordinator with the task.
//
// Install, from the repository root:
//   ln -s "$PWD/herdr/dispatch" ~/.config/herdr-app/mods/dispatch

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea } from "gpui-base";
import { appHome, closeOverlay, exec, props, readTextFile, run, theme } from "herdr";
import { AGENTS, argv, message, parseModels, parseYamlMaps, validModel } from "./core.js";

const icon = (name) => svg(`mods/dispatch/${name}.svg`);
const ROLES = [["coordinator", "Coordinator"], ["developer", "Developer"], ["reviewer", "Reviewer"]];

export default class Dispatch extends View {
  init(_props, cx) {
    this.error = null;
    this.repo = null;
    this.registry = null;
    this.installed = [];
    this.models = {}; // agent -> string[], or "loading"
    this.roles = {};
    this.project = null;
    this.workers = 1;
    this.open = null; // the field whose options show, e.g. "developer.model"
    this.task = TextareaState.new({ placeholder: "What needs to be done?", rows: 5 });
    this.task.on("change", (_e, cx) => cx.notify());
    this.filter = InputState.new({ placeholder: "Search or type a model" });
    this.filter.on("change", (_e, cx) => cx.notify());
    this.filter.on("submit", (_e, cx) => this.pickTyped(cx));
    this.task.focus();
    cx.spawn(async (cx) => {
      try {
        await this.load();
      } catch (e) {
        this.error = String(e?.message ?? e);
      }
      cx.notify();
    });
  }

  async load() {
    // The mod folder is a link into the coordinator repository.
    const link = await exec("readlink", [`${appHome()}/mods/dispatch`]);
    const repo = link.stdout.trim().replace(/\/herdr\/dispatch\/?$/, "");
    const text = repo && (await readTextFile(`${repo}/projects.yaml`));
    if (!text) throw new Error("projects.yaml not found. Install this mod as a symlink from the coordinator repository.");
    const registry = parseYamlMaps(text);
    const names = Object.keys(AGENTS);
    const found = await exec("sh", ["-c", 'for b in "$@"; do command -v "$b" >/dev/null && echo "$b"; done; true', "sh", ...names.map((n) => AGENTS[n].bin)]);
    const bins = found.stdout.split("\n");
    this.installed = names.filter((n) => bins.includes(AGENTS[n].bin));
    for (const [role] of ROLES) {
      const d = registry.defaults?.[role];
      if (!AGENTS[d?.agent]) throw new Error(`projects.yaml: defaults.${role}.agent is not valid`);
      this.roles[role] = { agent: d.agent, model: d.model ?? "", effort: d.effort ?? "" };
    }
    this.registry = registry;
    this.repo = repo;
    this.setProject(Object.keys(registry.projects ?? {})[0]);
  }

  limit() {
    return Number(this.registry.projects[this.project]?.max_parallel_workers ?? this.registry.defaults.max_parallel_workers) || 1;
  }

  setProject(name) {
    if (!name) throw new Error("projects.yaml has no projects");
    this.project = name;
    this.workers = this.limit();
  }

  toggle(field, cx) {
    this.open = this.open === field ? null : field;
    const [role, part] = field.split(".");
    if (this.open && part === "model") {
      this.filter.set_value("");
      this.filter.focus();
      this.loadModels(this.roles[role].agent, cx);
    }
    cx.notify();
  }

  loadModels(agent, cx) {
    const { bin, list } = AGENTS[agent];
    if (!list || this.models[agent]) return;
    this.models[agent] = "loading";
    cx.spawn(async (cx) => {
      const r = await exec(bin, list).catch(() => null);
      this.models[agent] = r?.code === 0 ? parseModels(agent, r.stdout) : [];
      cx.notify();
    });
  }

  choose(field, value, cx) {
    const [role, part] = field.split(".");
    if (role === "project") this.setProject(value);
    else if (role === "workers") this.workers = value;
    else if (part === "agent") {
      // Models and efforts differ per agent.
      if (this.roles[role].agent !== value) this.roles[role] = { agent: value, model: "", effort: "" };
    } else this.roles[role][part] = value;
    this.open = null;
    this.task.focus();
    cx.notify();
  }

  pickTyped(cx) {
    const typed = this.filter.value().trim();
    if (this.open?.endsWith(".model") && typed && validModel(typed)) this.choose(this.open, typed, cx);
  }

  options(field) {
    const [role, part] = field.split(".");
    if (role === "project") return Object.keys(this.registry.projects).map((v) => [v, v]);
    if (role === "workers") return Array.from({ length: this.limit() }, (_, i) => [i + 1, String(i + 1)]);
    if (part === "agent") return this.installed.map((v) => [v, AGENTS[v].label]);
    const agent = AGENTS[this.roles[role].agent];
    if (part === "effort") return [["", "Default"], ...agent.efforts.map((v) => [v, v])];
    const typed = this.filter.value().trim();
    const loaded = this.models[this.roles[role].agent];
    const known = agent.models ?? (Array.isArray(loaded) ? loaded : []);
    const list = known.filter((m) => m.toLowerCase().includes(typed.toLowerCase())).map((v) => [v, v]);
    if (!typed) return [["", "Default"], ...list];
    return known.includes(typed) || !validModel(typed) ? list : [...list, [typed, `Use "${typed}"`]];
  }

  ready() {
    return Boolean(this.repo && this.task.value().trim() && ROLES.every(([r]) => this.installed.includes(this.roles[r].agent)));
  }

  send() {
    if (!this.ready()) return;
    const task = this.task.value().trim();
    const title = task.split("\n")[0];
    run("tab.new", {
      name: `${this.project}: ${title.length > 32 ? `${title.slice(0, 31)}…` : title}`,
      folder: this.repo,
      argv: argv(this.roles.coordinator),
      task: message({ task, project: this.project, developer: this.roles.developer, reviewer: this.roles.reviewer, workers: this.workers }),
    });
    closeOverlay(props().overlay);
  }

  current(field) {
    const [role, part] = field.split(".");
    return role === "project" ? this.project : role === "workers" ? this.workers : this.roles[role][part];
  }

  // A pop-up button: the value and a small up-down chevron.
  field(t, field, text, enabled = true) {
    return h_flex().id(`dp-${field}`).min_w(0).h(24).px(7).gap(4).items_center().justify_end().rounded(6).text_size(12.5)
      .text_color(enabled ? t.foreground : t.dim)
      .when(this.open === field, (el) => el.bg(t.selected))
      .when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.toggle(field, cx)))
      .child(div().min_w(0).truncate().child(text))
      .when(enabled, (el) => el.child(icon("updown").size(11).flex_none().text_color(t.muted)));
  }

  // The open field's options, under its row.
  panel(t, prefix) {
    const field = this.open;
    if (!field || field.split(".")[0] !== prefix) return [];
    const model = field.endsWith(".model");
    const loading = model && this.models[this.roles[prefix].agent] === "loading";
    const current = this.current(field);
    return [v_flex().mx(8).mb(8).p(4).gap(2).rounded(8).bg(t.background).border_1().border_color(t.border)
      .when(model, (el) => el.child(Input.new(this.filter).h(26).px(8).items_center().rounded(5).bg(t.raised).text_size(12.5)))
      .child(v_flex().id(`dp-options-${field}`).max_h(156).min_h(0).overflow_y_scroll().children(
        this.options(field).map(([value, label]) =>
          h_flex().id(`dp-${field}-${value}`).flex_none().h(24).px(6).gap(6).items_center().rounded(5).text_size(12.5).cursor_pointer()
            .hover((s) => s.bg(t.accent).text_color(t.accent_foreground)).on_click((_e, cx) => this.choose(field, value, cx))
            .child(div().w(12).flex_none().when(value === current, (el) => el.child(icon("check").size(11))))
            .child(div().flex_1().min_w(0).truncate().child(label)))))
      .when(loading, (el) => el.child(div().px(8).py(3).text_size(11.5).text_color(t.dim).child("Loading models…")))];
  }

  row(t, prefix, label, fields) {
    return v_flex()
      .child(h_flex().h(36).pl(12).pr(5).gap(2).items_center()
        .child(div().flex_1().text_size(13).child(label)).children(fields))
      .children(this.panel(t, prefix));
  }

  roleRow(t, role, label) {
    const { agent, model, effort } = this.roles[role];
    const { efforts, label: name } = AGENTS[agent];
    return this.row(t, role, label, [
      this.field(t, `${role}.agent`, this.installed.includes(agent) ? name : `${name} (not installed)`).w(118),
      this.field(t, `${role}.model`, model || "Default").w(136),
      this.field(t, `${role}.effort`, efforts ? effort || "Default" : "–", Boolean(efforts)).w(82),
    ]);
  }

  // Rows in one rounded card, split by hairlines.
  card(t, rows) {
    return v_flex().rounded(10).bg(t.surface).border_1().border_color(t.border).children(
      rows.flatMap((row, i) => (i ? [div().h(1).ml(12).bg(t.border), row] : [row])));
  }

  render() {
    const t = theme();
    const ready = this.ready();
    const button = (id, label) => div().id(id).h(26).px(14).flex().items_center().rounded(6).text_size(12.5).font_medium().child(label);
    return v_flex().id("dispatch").w_full().p(16).gap(12).bg(t.popover).text_color(t.foreground)
      .child(div().text_size(13).font_semibold().child("New Task"))
      .child(this.card(t, [Textarea.new(this.task).w_full().h(84).px(12).py(9).text_size(13)]))
      .when(Boolean(this.error), (el) => el.child(div().text_size(12).text_color(t.blocked).child(this.error ?? "")))
      .children(this.repo ? [
        this.card(t, [
          this.row(t, "project", "Project", [this.field(t, "project", this.project)]),
          this.row(t, "workers", "Max workers", [this.field(t, "workers", String(this.workers))]),
        ]),
        this.card(t, ROLES.map(([role, label]) => this.roleRow(t, role, label))),
      ] : [])
      .child(h_flex().gap(8).justify_end()
        .child(button("dp-cancel", "Cancel").bg(t.raised).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(() => closeOverlay(props().overlay)))
        .child(button("dp-send", "Start").bg(t.accent).text_color(t.accent_foreground)
          .when(!ready, (el) => el.opacity(0.4))
          .when(ready, (el) => el.cursor_pointer().hover((s) => s.opacity(0.88)).on_click(() => this.send()))));
  }
}
