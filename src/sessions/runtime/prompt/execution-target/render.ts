import type { ConnectedExecutionTarget } from "../../../../config/execution-target/target-types.ts";

export function renderExecutionTarget({ id, label, local, facts }: ConnectedExecutionTarget): string {
  return `<execution_target>
Instance ID: ${id}
Label: ${label}
Relative to Gateway: ${local ? "local" : "remote"}
Hostname: ${facts.hostname}
User: ${facts.username}
Home: ${facts.home}
Login shell: ${facts.shell}
OS: ${facts.distribution} (${facts.architecture})
Kernel Python: ${facts.pythonVersion} (${facts.executable})
The kernel, file tools and bash run on this machine. ~ refers to this user's home here.
</execution_target>`;
}
