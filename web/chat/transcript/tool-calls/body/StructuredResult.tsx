import { useMemo } from "react";
import { Table, Tree, type TreeNodeData } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import { isPayload, type Payload } from "../../../payload/is-payload.ts";

type StructuredResultProps = { value: Payload | unknown[] };

export function StructuredResult({ value }: StructuredResultProps) {
  const view = useMemo(() => {
    if (Array.isArray(value) && value.every(isPayload) && value[0]) {
      const keys = Object.keys(value[0]);
      if (keys.length && value.every(row => Object.keys(row).length === keys.length && keys.every(key =>
        Object.hasOwn(row, key) && (row[key] === null || typeof row[key] !== "object")))) {
        return { keys, rows: value };
      }
    }
    return { nodes: treeNodes(value, "") };
  }, [value]);
  if (view.rows) return <div className="pi-result-table">
    <Table fz={12} horizontalSpacing={12} verticalSpacing={8}>
      <Table.Thead><Table.Tr>{view.keys.map(key => <Table.Th key={key}>{key}</Table.Th>)}</Table.Tr></Table.Thead>
      <Table.Tbody>{view.rows.map((row, index) => <Table.Tr key={index}>
        {view.keys.map(key => <Table.Td key={key} data-type={typeof row[key]}>{typeof row[key] === "string" ? row[key] : JSON.stringify(row[key])}</Table.Td>)}
      </Table.Tr>)}</Table.Tbody>
    </Table>
  </div>;
  if (!view.nodes.length) return <code>{JSON.stringify(value)}</code>;
  return <Tree data={view.nodes} className="pi-result-tree" levelOffset={14} fz={12} allowRangeSelection={false} />;
}

function treeNodes(value: Payload | unknown[], parent: string): TreeNodeData[] {
  return Object.entries(value).map(([name, item], index) => {
    const id = `${parent}/${index}`;
    const children = isPayload(item) || Array.isArray(item) ? treeNodes(item, id) : undefined;
    const count = children?.length;
    return { value: id, children, label: <>
      {count ? <IconChevronRight size={13} aria-hidden="true" /> : null}
      <span className="pi-result-key">{Array.isArray(value) ? `[${name}]` : JSON.stringify(name)}</span>{": "}
      {count ? <span className="pi-result-count">{Array.isArray(item) ? `[${count}]` : `{${count}}`}</span>
        : <span data-type={typeof item}>{JSON.stringify(item)}</span>}
    </> };
  });
}
