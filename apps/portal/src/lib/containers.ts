import { containerNumber } from './schema';

export interface ParsedContainer {
  container_number: string;
  size_type: string;
  seal_number: string | null;
  gross_weight_kg: number | null;
  net_weight_kg: number | null;
}

/**
 * Reads containers typed or pasted from a spreadsheet, one per line:
 * number, size, seal, gross kg, net kg. Everything after the number may be left out.
 */
export function parseContainers(text: string): ParsedContainer[] {
  const rows = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [number = '', size = '', seal = '', gross = '', net = ''] = line
        .split(line.includes('\t') ? '\t' : /[,;]/)
        .map((cell) => cell.trim());
      const parsed = containerNumber.safeParse(number);
      if (!parsed.success) {
        throw new Error(
          `Line ${index + 1}: "${number}" is not a container number. ${parsed.error.issues[0]!.message}.`,
        );
      }
      const weight = (value: string) => {
        if (!value) return null;
        const kilos = Number(value.replace(/ /g, ''));
        if (!(kilos > 0)) throw new Error(`Line ${index + 1}: "${value}" is not a weight in kg.`);
        return kilos;
      };
      return {
        container_number: parsed.data,
        size_type: size || '20GP',
        seal_number: seal || null,
        gross_weight_kg: weight(gross),
        net_weight_kg: weight(net),
      };
    });
  const repeated = rows.find(
    (row, index) => rows.findIndex((other) => other.container_number === row.container_number) !== index,
  );
  if (repeated) throw new Error(`${repeated.container_number} is listed twice.`);
  return rows;
}
