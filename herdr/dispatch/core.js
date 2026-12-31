// Logic without UI or Herdr calls, so it can be tested with `node --test`.

const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"];
const HERMES_EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];

// `models`: fixed suggestions. `list`: arguments that print the models.
// Any other model can be typed. No `efforts`: the agent has no such option
// (Cursor puts the effort in the model name).
export const AGENTS = {
  claude: { label: "Claude Code", bin: "claude", args: [], models: ["fable", "opus", "sonnet", "haiku"], efforts: CLAUDE_EFFORTS, effortFlag: "--effort" },
  cursor: { label: "Cursor", bin: "cursor-agent", args: [], list: ["--list-models"] },
  gemini: { label: "Gemini", bin: "gemini", args: [] },
  hermes: { label: "Hermes", bin: "hermes", args: ["chat"], efforts: HERMES_EFFORTS, effortFlag: "--reasoning" },
  // Only `opencode mini` accepts --model interactively.
  opencode: { label: "OpenCode", bin: "opencode", args: ["mini"], list: ["models"] },
};

export function argv({ agent, model, effort }) {
  const a = AGENTS[agent];
  if (!a) throw new Error(`Unknown agent: ${agent}`);
  return [a.bin, ...a.args, ...(model ? ["--model", model] : []), ...(effort && a.efforts ? [a.effortFlag, effort] : [])];
}

const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`);
export const command = (choice) => argv(choice).map(quote).join(" ");

// A model is one word: it must not become extra arguments.
export const validModel = (s) => s === "" || /^[^\s-]\S*$/.test(s);

export function parseModels(agent, stdout) {
  const lines = stdout.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/[\u200b-\u200d]/g, "").split(/\r?\n/).map((l) => l.trim());
  if (agent === "cursor") return lines.map((l) => l.match(/^(\S+) - /)?.[1]).filter(Boolean);
  return lines.filter((l) => /^[^\s/]+\/\S+$/.test(l));
}

// projects.yaml uses nested maps of plain scalars only; this reads just that.
export function parseYamlMaps(text) {
  const root = {};
  const stack = [{ indent: -1, map: root }];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/(^|\s)#.*$/, "").trimEnd();
    if (!line.trim()) continue;
    const m = line.match(/^( *)([\w.-]+):(?:\s+(.*))?$/);
    if (!m) throw new Error(`projects.yaml: unsupported line: ${raw.trim()}`);
    while (stack.at(-1).indent >= m[1].length) stack.pop();
    const value = m[3]?.replace(/^(["'])(.*)\1$/, "$2");
    if (value === undefined) {
      const map = {};
      stack.at(-1).map[m[2]] = map;
      stack.push({ indent: m[1].length, map });
    } else stack.at(-1).map[m[2]] = value;
  }
  return root;
}

export function message({ task, project, developer, reviewer, workers }) {
  return [
    `Project: ${project}`,
    `Developer command: ${command(developer)}`,
    `Reviewer command: ${command(reviewer)}`,
    `Max parallel workers: ${workers}`,
    "",
    "Task:",
    task.trim(),
  ].join("\n");
}
