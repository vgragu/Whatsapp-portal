import * as fs from 'fs';

export interface Contact {
  phone: string;
  firstName?: string;
  lastName?: string;
  city?: string;
  country?: string;
}

// -------------------------
// FIX scientific notation
// -------------------------
function fixPhoneNumber(value: any): string {
  if (!value) return "";

  // Already a string and doesn't contain scientific notation
  if (typeof value === "string") {
    if (/e\+/i.test(value)) {
      // Convert scientific notation string → number → full string
      return Number(value).toLocaleString("fullwide", { useGrouping: false });
    }
    return value.trim();
  }

  // If number, also convert to full string (Excel number)
  return Number(value).toLocaleString("fullwide", { useGrouping: false });
}

export function parseContactsFromFile(filePath: string): Contact[] {
  const results: Contact[] = [];
  const fileContent = fs.readFileSync(filePath, 'utf8');

  const lines = fileContent
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(',');
    if (row.length < 1) continue;

    const contact: any = {};
    headers.forEach((h, idx) => {
      contact[h] = row[idx]?.trim();
    });

    if (contact.phone) {
      const phone = fixPhoneNumber(contact.phone);

      results.push({
        phone,
        firstName: contact.firstname ?? contact.first_name ?? "",
        lastName: contact.lastname ?? contact.last_name ?? "",
        city: contact.city ?? "",
        country: contact.country ?? "",
      });
    }
  }

  return results;
}
