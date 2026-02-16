import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateGroupDto } from './dto/update-group.dto';
import * as fs from 'fs';
import * as fastcsv from 'fast-csv';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { Express, Response } from 'express';

@Injectable()
export class GroupService {
  private static readonly COUNTRY_RULES: Record<
    string,
    { code: string; lengths: number[]; starts?: string[] }
  > = {
      AF: { code: '93', lengths: [9] },
      AL: { code: '355', lengths: [8, 9] },
      DZ: { code: '213', lengths: [9] },
      AS: { code: '1', lengths: [10] },
      AD: { code: '376', lengths: [6, 7, 8, 9] },
      AO: { code: '244', lengths: [9] },
      AI: { code: '1', lengths: [10] },
      AG: { code: '1', lengths: [10] },
      AR: { code: '54', lengths: [10] },
      AM: { code: '374', lengths: [8] },
      AW: { code: '297', lengths: [7] },
      AU: { code: '61', lengths: [9], starts: ['4'] },
      AT: { code: '43', lengths: [10, 11, 12, 13] },
      AZ: { code: '994', lengths: [9] },
      BS: { code: '1', lengths: [10] },
      BH: { code: '973', lengths: [8], starts: ['3', '6'] },
      BD: { code: '880', lengths: [10] },
      BB: { code: '1', lengths: [10] },
      BY: { code: '375', lengths: [9] },
      BE: { code: '32', lengths: [9] },
      BZ: { code: '501', lengths: [7] },
      BJ: { code: '229', lengths: [8] },
      BM: { code: '1', lengths: [10] },
      BT: { code: '975', lengths: [8] },
      BO: { code: '591', lengths: [8] },
      BA: { code: '387', lengths: [8, 9] },
      BW: { code: '267', lengths: [7, 8] },
      BR: { code: '55', lengths: [10, 11] },
      IO: { code: '246', lengths: [7] },
      VG: { code: '1', lengths: [10] },
      BN: { code: '673', lengths: [7] },
      BG: { code: '359', lengths: [8, 9] },
      BF: { code: '226', lengths: [8] },
      BI: { code: '257', lengths: [8] },
      KH: { code: '855', lengths: [8, 9] },
      CM: { code: '237', lengths: [9] },
      CA: { code: '1', lengths: [10] },
      CV: { code: '238', lengths: [7] },
      KY: { code: '1', lengths: [10] },
      CF: { code: '236', lengths: [8] },
      TD: { code: '235', lengths: [8] },
      CL: { code: '56', lengths: [9] },
      CN: { code: '86', lengths: [11] },
      CX: { code: '61', lengths: [9] },
      CC: { code: '61', lengths: [9] },
      CO: { code: '57', lengths: [10] },
      KM: { code: '269', lengths: [7] },
      CK: { code: '682', lengths: [5] },
      CR: { code: '506', lengths: [8] },
      HR: { code: '385', lengths: [8, 9] },
      CU: { code: '53', lengths: [8] },
      CY: { code: '357', lengths: [8] },
      CZ: { code: '420', lengths: [9] },
      CD: { code: '243', lengths: [9] },
      DK: { code: '45', lengths: [8] },
      DJ: { code: '253', lengths: [6] },
      DM: { code: '1', lengths: [10] },
      DO: { code: '1', lengths: [10] },
      EC: { code: '593', lengths: [9] },
      EG: { code: '20', lengths: [10, 11] },
      SV: { code: '503', lengths: [8] },
      GQ: { code: '240', lengths: [9] },
      ER: { code: '291', lengths: [7] },
      EE: { code: '372', lengths: [7, 8] },
      ET: { code: '251', lengths: [9] },
      FK: { code: '500', lengths: [5] },
      FO: { code: '298', lengths: [6] },
      FJ: { code: '679', lengths: [7] },
      FI: { code: '358', lengths: [5, 6, 7, 8, 9, 10] },
      FR: { code: '33', lengths: [9] },
      GF: { code: '594', lengths: [9] },
      PF: { code: '689', lengths: [8] },
      GA: { code: '241', lengths: [7, 8] },
      GM: { code: '220', lengths: [7] },
      GE: { code: '995', lengths: [9] },
      DE: { code: '49', lengths: [10, 11] },
      GH: { code: '233', lengths: [9] },
      GI: { code: '350', lengths: [8] },
      GR: { code: '30', lengths: [10] },
      GL: { code: '299', lengths: [6] },
      GD: { code: '1', lengths: [10] },
      GP: { code: '590', lengths: [9] },
      GU: { code: '1', lengths: [10] },
      GT: { code: '502', lengths: [8] },
      GN: { code: '224', lengths: [9] },
      GW: { code: '245', lengths: [7] },
      GY: { code: '592', lengths: [7] },
      HT: { code: '509', lengths: [8] },
      HN: { code: '504', lengths: [8] },
      HK: { code: '852', lengths: [8] },
      HU: { code: '36', lengths: [9] },
      IS: { code: '354', lengths: [7] },
      IN: { code: '91', lengths: [10], starts: ['6', '7', '8', '9'] },
      ID: { code: '62', lengths: [9, 10, 11, 12] },
      IR: { code: '98', lengths: [10] },
      IQ: { code: '964', lengths: [10] },
      IE: { code: '353', lengths: [9] },
      IL: { code: '972', lengths: [9] },
      IT: { code: '39', lengths: [9, 10] },
      JM: { code: '1', lengths: [10] },
      JP: { code: '81', lengths: [10] },
      JO: { code: '962', lengths: [9] },
      KZ: { code: '7', lengths: [10] },
      KE: { code: '254', lengths: [9] },
      KI: { code: '686', lengths: [8] },
      KW: { code: '965', lengths: [8], starts: ['5', '6', '9'] },
      KG: { code: '996', lengths: [9] },
      LA: { code: '856', lengths: [10] },
      LV: { code: '371', lengths: [8] },
      LB: { code: '961', lengths: [7, 8] },
      LS: { code: '266', lengths: [8] },
      LR: { code: '231', lengths: [7, 8] },
      LY: { code: '218', lengths: [9] },
      LI: { code: '423', lengths: [7] },
      LT: { code: '370', lengths: [8] },
      LU: { code: '352', lengths: [9] },
      MO: { code: '853', lengths: [8] },
      MK: { code: '389', lengths: [8] },
      MG: { code: '261', lengths: [9] },
      MW: { code: '265', lengths: [9] },
      MY: { code: '60', lengths: [9, 10], starts: ['1'] },
      MV: { code: '960', lengths: [7] },
      ML: { code: '223', lengths: [8] },
      MT: { code: '356', lengths: [8] },
      MH: { code: '692', lengths: [7] },
      MQ: { code: '596', lengths: [9] },
      MR: { code: '222', lengths: [8] },
      MU: { code: '230', lengths: [7, 8] },
      YT: { code: '262', lengths: [9] },
      MX: { code: '52', lengths: [10] },
      FM: { code: '691', lengths: [7] },
      MD: { code: '373', lengths: [8] },
      MC: { code: '377', lengths: [8, 9] },
      MN: { code: '976', lengths: [8] },
      ME: { code: '382', lengths: [8] },
      MS: { code: '1', lengths: [10] },
      MA: { code: '212', lengths: [9] },
      MZ: { code: '258', lengths: [9] },
      MM: { code: '95', lengths: [7, 8, 9, 10] },
      NA: { code: '264', lengths: [9] },
      NR: { code: '674', lengths: [7] },
      NP: { code: '977', lengths: [10] },
      NL: { code: '31', lengths: [9] },
      NC: { code: '687', lengths: [6] },
      NZ: { code: '64', lengths: [8, 9, 10] },
      NI: { code: '505', lengths: [8] },
      NE: { code: '227', lengths: [8] },
      NG: { code: '234', lengths: [10] },
      NU: { code: '683', lengths: [4] },
      NF: { code: '672', lengths: [6] },
      KP: { code: '850', lengths: [10] },
      MP: { code: '1', lengths: [10] },
      NO: { code: '47', lengths: [8] },
      OM: { code: '968', lengths: [8], starts: ['7', '9'] },
      PK: { code: '92', lengths: [10] },
      PW: { code: '680', lengths: [7] },
      PS: { code: '970', lengths: [9] },
      PA: { code: '507', lengths: [7, 8] },
      PG: { code: '675', lengths: [8] },
      PY: { code: '595', lengths: [9] },
      PE: { code: '51', lengths: [9] },
      PH: { code: '63', lengths: [10] },
      PL: { code: '48', lengths: [9] },
      PT: { code: '351', lengths: [9] },
      PR: { code: '1', lengths: [10] },
      QA: { code: '974', lengths: [8], starts: ['3', '5', '6', '7'] },
      RE: { code: '262', lengths: [9] },
      RO: { code: '40', lengths: [9] },
      RU: { code: '7', lengths: [10] },
      RW: { code: '250', lengths: [9] },
      SH: { code: '290', lengths: [4] },
      KN: { code: '1', lengths: [10] },
      LC: { code: '1', lengths: [10] },
      PM: { code: '508', lengths: [6] },
      VC: { code: '1', lengths: [10] },
      WS: { code: '685', lengths: [7] },
      SM: { code: '378', lengths: [10] },
      ST: { code: '239', lengths: [7] },
      SA: { code: '966', lengths: [9], starts: ['5'] },
      SN: { code: '221', lengths: [9] },
      RS: { code: '381', lengths: [8, 9] },
      SC: { code: '248', lengths: [7] },
      SL: { code: '232', lengths: [8] },
      SG: { code: '65', lengths: [8], starts: ['8', '9'] },
      SK: { code: '421', lengths: [9] },
      SI: { code: '386', lengths: [8] },
      SB: { code: '677', lengths: [7] },
      SO: { code: '252', lengths: [9] },
      ZA: { code: '27', lengths: [9] },
      KR: { code: '82', lengths: [9, 10, 11] },
      ES: { code: '34', lengths: [9] },
      LK: { code: '94', lengths: [9] },
      SD: { code: '249', lengths: [9] },
      SR: { code: '597', lengths: [6, 7] },
      SZ: { code: '268', lengths: [8] },
      SE: { code: '46', lengths: [7, 8, 9, 10] },
      CH: { code: '41', lengths: [9] },
      SY: { code: '963', lengths: [9] },
      TW: { code: '886', lengths: [9] },
      TJ: { code: '992', lengths: [9] },
      TZ: { code: '255', lengths: [9] },
      TH: { code: '66', lengths: [9] },
      TL: { code: '670', lengths: [8] },
      TG: { code: '228', lengths: [8] },
      TK: { code: '690', lengths: [4] },
      TO: { code: '676', lengths: [5] },
      TT: { code: '1', lengths: [10] },
      TN: { code: '216', lengths: [8] },
      TR: { code: '90', lengths: [10] },
      TM: { code: '993', lengths: [8] },
      TC: { code: '1', lengths: [10] },
      TV: { code: '688', lengths: [5] },
      UG: { code: '256', lengths: [9] },
      UA: { code: '380', lengths: [9] },
      AE: { code: '971', lengths: [9], starts: ['5'] },
      GB: { code: '44', lengths: [10], starts: ['7'] },
      UK: { code: '44', lengths: [10], starts: ['7'] }, // GB Handling
      US: { code: '1', lengths: [10] },
      USA: { code: '1', lengths: [10] }, // Alias
      UY: { code: '598', lengths: [8] },
      UZ: { code: '998', lengths: [9] },
      VU: { code: '678', lengths: [5, 7] },
      VE: { code: '58', lengths: [10] },
      VN: { code: '84', lengths: [9, 10] },
      VI: { code: '1', lengths: [10] },
      WF: { code: '681', lengths: [6] },
      YE: { code: '967', lengths: [9] },
      ZM: { code: '260', lengths: [9] },
      ZW: { code: '263', lengths: [9] },
    };

  constructor(private prisma: PrismaService) { }

  private async validateObjectId(
    id: string,
    label: string,
    checkDbModel?: 'group' | 'contact' | 'tenant' | 'user',
  ) {
    if (!id) {
      throw new NotFoundException(`${label} not found`);
    }
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException(`Invalid ${label}: ${id}`);
    }

    if (checkDbModel) {
      let count = 0;
      const where: any = {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      };

      if (checkDbModel === 'group') {
        count = await this.prisma.group.count({ where });
      } else if (checkDbModel === 'contact') {
        count = await this.prisma.contact.count({ where });
      } else if (checkDbModel === 'tenant') {
        const tenantWhere: any = { id };

        count = await this.prisma.tenant.count({ where: tenantWhere });
      } else if (checkDbModel === 'user') {
        const userWhere: any = { id };
        count = await this.prisma.user.count({ where: userWhere });
      }

      if (count === 0) {
        throw new NotFoundException(`${label} not found`);
      }
    }
  }

  // --- Rename a group ---
  async renameGroup(id: string, name: string) {
    await this.validateObjectId(id, 'Group ID', 'group');
    return this.prisma.group.update({
      where: { id },
      data: { name, updatedAt: new Date() },
    });
  }

  // --- Get all groups with contact counts ---
  async findAllWithCounts(tenantId: string) {
    await this.validateObjectId(tenantId, 'Tenant ID', 'tenant');
    return this.prisma.group.findMany({
      where: {
        businessId: tenantId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      } as any,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
        createdById: true,
        _count: { select: { contacts: true } },
      },
    });
  }

  // Helper: convert any cell value to a normalized trimmed string (or null)
  private toStr(val: any): string | null {
    if (val === null || val === undefined) return null;

    if (typeof val === 'string') {
      const s = val.trim();
      return s === '' ? null : s;
    }

    if (typeof val === 'number') {
      let s = val.toString();
      s = s.replace(/\.0+$/, '');
      return s;
    }

    try {
      const s = String(val).trim();
      return s === '' ? null : s;
    } catch {
      return null;
    }
  }
  // number validation
  private normalizePhone(
    raw: any,
    country?: string | null,
    defaultCountry?: string | null,
    countryMode: string = 'single', // 'single' | 'multiple'
  ): { phone: string | null; error?: string } {
    if (raw === null || raw === undefined) return { phone: null, error: 'Phone number is empty' };

    // 1) Handle Excel scientific: "9.18826E+11" -> Reject as likely precision loss
    if (typeof raw === 'string' && /^[0-9.]+e[+-]?[0-9]+$/i.test(raw.trim())) {
      return { phone: null, error: 'Scientific Notation (Excel Error)' };
    }

    // 2) If numeric cell (JS number), stringify it without decimals
    if (typeof raw === 'number') {
      raw = raw.toFixed(0);
    }

    // 3) Normalize string
    let str = String(raw).trim();
    if (!str) return { phone: null, error: 'Phone number is empty' };

    // 4) Remove common non-digit decorations
    str = str.replace(/[\s\-().]/g, '');

    // Replace leading +
    if (str.startsWith('+')) str = str.slice(1);

    // Convert leading 00 international prefix to nothing
    if (str.startsWith('00')) {
      str = str.replace(/^00+/, '');
    }

    // Now remove any non-digit chars
    str = str.replace(/\D/g, '');

    if (!str) return { phone: null, error: 'Invalid characters in phone number' };

    // Remove leading zeros
    while (str.length > 0 && str.startsWith('0')) {
      if (str.length - 1 < 7) break;
      str = str.replace(/^0+/, '');
    }

    // --- LOGIC SPLIT BASED ON MODE ---

    // MULTIPLE COUNTRY MODE
    if (countryMode === 'multiple') {
      if (str.length >= 8) {
        return { phone: str };
      }
      return { phone: null, error: 'Phone number too short (min 8 digits)' };
    }

    // SINGLE COUNTRY MODE
    const effectiveCountry = country || defaultCountry;
    const countryCode = this.getCountryCallingCode(effectiveCountry);

    if (!countryCode) {
      // Fallback if no country known: default 7-15
      if (str.length >= 7 && str.length <= 15) return { phone: str };
      return { phone: null, error: 'Invalid length (expected 7-15 digits)' };
    }

    // Lookup rules
    const cCodeUpper = effectiveCountry?.trim().toUpperCase() ?? '';
    const rule = GroupService.COUNTRY_RULES[cCodeUpper];

    // Attempt to strip country code if present
    let body = str;
    if (str.startsWith(countryCode)) {
      const remainder = str.slice(countryCode.length);
      // Avoid over-stripping if remainder is too short to be a phone
      if (remainder.length >= 4) {
        body = remainder;
      }
    }

    // Validation
    const validLengths = rule?.lengths ?? [10];

    if (rule) {
      const isValidLength = rule.lengths.includes(body.length);
      if (isValidLength) {
        if (rule.starts && rule.starts.length > 0) {
          const startsWithValid = rule.starts.some((p) => body.startsWith(p));
          if (startsWithValid) {
            return { phone: `${countryCode}${body}` };
          } else {
            return {
              phone: null,
              error: `Invalid number for ${effectiveCountry}: must start with ${rule.starts.join(', ')}`,
            };
          }
        }
        return { phone: `${countryCode}${body}` };
      } else {
        return {
          phone: null,
          error: `Invalid length for ${effectiveCountry}: expected ${rule.lengths.join(' or ')} digits, got ${body.length}`,
        };
      }
    } else {
      // Generic fallback for any valid looking length if country code checks out
      if (body.length >= 7 && body.length <= 12) {
        return { phone: `${countryCode}${body}` };
      }
      return { phone: null, error: `Invalid length for country code ${countryCode}: expected 7-12 digits, got ${body.length}` };
    }
  }

  private getCountryCallingCode(country?: string | null): string | null {
    if (!country) return null;
    const s = String(country).trim().toUpperCase();

    // Direct check if it's a numeric code
    if (/^\d{1,4}$/.test(s)) return s;

    // Lookup in rules
    return GroupService.COUNTRY_RULES[s]?.code ?? null;
  }

  // Helper: get first matching field from row with normalization
  private getField(row: any, ...keys: string[]): string | null {
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(row, k)) {
        const v = this.toStr(row[k]);
        if (v) return v;
      }
    }

    const lowerRowKeys = Object.keys(row).reduce(
      (acc, key) => {
        acc[key.toLowerCase()] = key;
        return acc;
      },
      {} as Record<string, string>,
    );

    for (const k of keys) {
      const mappedKey = lowerRowKeys[k.toLowerCase()];
      if (mappedKey) {
        const v = this.toStr(row[mappedKey]);
        if (v) return v;
      }
    }

    return null;
  }
  // csv or exel file reader
  async createGroupAndAssignCsv(
    file: Express.Multer.File,
    name: string,
    businessId: string,
    userId: string,
    opts?: { channel?: string; countryMode?: string; country?: string },
  ) {
    await this.validateObjectId(businessId, 'Business ID', 'tenant');
    // userId might be from request user, usually safe, but good to validate
    await this.validateObjectId(userId, 'User ID', 'user');

    // Check if group name already exists for this tenant
    const existingGroupCount = await this.prisma.group.count({
      where: {
        name: name,
        businessId: businessId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      } as any,
    });

    if (existingGroupCount > 0) {
      throw new BadRequestException('Group with this name already exists');
    }

    // 1. READ FILE CONTENT FIRST
    let rows: any[] = [];
    const ext = path.extname(file.originalname).toLowerCase();

    try {
      if (ext === '.xlsx') {
        const workbook = XLSX.readFile(file.path);
        const sheetName = workbook.SheetNames[0];
        rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
          defval: null,
        });
      } else {
        await new Promise<void>((resolve, reject) => {
          fs.createReadStream(file.path)
            .pipe(fastcsv.parse({ headers: true }))
            .on('error', (err) => reject(new BadRequestException(err.message)))
            .on('data', (row) => rows.push(row))
            .on('end', () => resolve());
        });
      }

      // 2. VALIDATE ROWS AND SEPARATE VALID/INVALID
      const validRowData: { data: any; originalIndex: number }[] = [];
      const skippedRows: { row: number; missing: string[]; data: any }[] = [];

      const requiredFields = [
        { keys: ['phone_no', 'phone', 'Phone No', 'phoneNo'], label: 'Phone' },
        {
          keys: ['first_name', 'firstname', 'First Name'],
          label: 'First Name',
        },
      ];

      rows.forEach((row, index) => {
        // Skip empty rows
        if (
          Object.values(row).every(
            (x) => x === null || x === undefined || String(x).trim() === '',
          )
        ) {
          return;
        }

        const missing: string[] = [];
        requiredFields.forEach((field) => {
          const value = this.getField(row, ...field.keys);
          if (!value) {
            missing.push(field.label);
          }
        });

        if (missing.length > 0) {
          skippedRows.push({
            row: index + 1,
            missing: missing,
            data: row,
          });
        } else {
          validRowData.push({ data: row, originalIndex: index + 1 });
        }
      });

      // If NO valid rows at all, we might want to throw or just return 0 imported
      if (validRowData.length === 0 && skippedRows.length > 0) {
        // Optionally you could throw here if you want to strictly enforce AT LEAST one valid row,
        // but for partial success we usually just return 0.
        // Let's create the group anyway if there's no fatal error, or maybe not?
        // User requested: "skip the missing field and upload the remaining field. then the skipped field should show in modal"
        // So if ALL are skipped, we just report all skipped.
        // However, creating an empty group might be weird. Let's proceed only if we have at least one valid row?
        // Or just create the group and it will vary. Let's create the group generally.
      }

      // 3. CREATE GROUP - DEFERRED until we have valid unique contacts
      // Logic moved to after processing loops

      // 4. PROCESS VALID ROWS
      // dedupe by normalized phone
      const uniqueContacts = new Map<string, any>();

      for (const { data: rawRow, originalIndex } of validRowData) {
        const phone = this.getField(
          rawRow,
          'phone_no',
          'phone',
          'Phone No',
          'phoneNo',
          'phone_no ',
        );
        if (!phone) continue; // Should be covered by validation, but safety check

        // NORMALIZE using row's country (if exists) or opts.country
        // If single mode, FORCE validation against the chosen country
        const rowCountry =
          opts?.countryMode === 'single' && opts?.country
            ? opts.country
            : (this.getField(rawRow, 'country', 'Country') ??
              opts?.country ??
              null);

        const validation = this.normalizePhone(
          phone,
          rowCountry,
          opts?.country,
          opts?.countryMode ?? 'single',
        );

        const normalizedPhone = validation.phone;

        if (!normalizedPhone) {
          skippedRows.push({
            row: originalIndex,
            missing: [validation.error || 'Invalid Phone Format'],
            data: rawRow,
          });
          continue;
        }

        if (uniqueContacts.has(normalizedPhone)) {
          skippedRows.push({
            row: originalIndex,
            missing: ['Duplicate Phone Number'],
            data: rawRow,
          });
        } else {
          uniqueContacts.set(normalizedPhone, {
            __normalizedPhone: normalizedPhone,
            __raw: rawRow,
          });
        }
      }

      // 3. CHECK UNIQUE CONTACTS AND CREATE GROUP IF VALID
      if (uniqueContacts.size === 0) {
        return {
          message: `Processed file. Imported: 0, Skipped: ${skippedRows.length}`,
          group: null,
          totalParsed: rows.length,
          importedCount: 0,
          skippedCount: skippedRows.length,
          skippedRows,
        };
      }

      const createdById = userId;
      const group = await this.prisma.group.create({
        data: {
          name,
          businessId,
          createdById,
        },
      });

      const contactsArray = Array.from(uniqueContacts.values()).map(
        (i) => i.__raw,
      );

      const contactData = contactsArray
        .map((row) => {
          const rawPhone =
            this.getField(row, 'phone_no', 'phone', 'Phone No', 'phoneNo') ??
            row['phone_no'] ??
            row['phone'];

          // If single mode, FORCE validation against the chosen country
          const rowCountry =
            opts?.countryMode === 'single' && opts?.country
              ? opts.country
              : (this.getField(row, 'country', 'Country') ??
                opts?.country ??
                null);
          const validation = this.normalizePhone(
            rawPhone,
            rowCountry,
            opts?.country,
            opts?.countryMode ?? 'single',
          );
          const phone = validation.phone;

          if (!phone) return null;

          return {
            firstName:
              this.getField(row, 'first_name', 'firstname', 'First Name') ||
              this.toStr(row['first_name']) ||
              this.toStr(row['firstname']) ||
              '',
            lastName:
              this.getField(row, 'last_name', 'lastname', 'Last Name') ||
              this.toStr(row['last_name']) ||
              this.toStr(row['lastname']) ||
              '',
            phone: phone.trim(),
            city:
              this.getField(row, 'city', 'City') ||
              this.toStr(row['city']) ||
              '',
            country:
              this.getField(row, 'country', 'Country') ||
              this.toStr(row['country']) ||
              '',
          };
        })
        .filter((c): c is NonNullable<typeof c> => !!c);

      const validContacts = contactData.filter((c) => c.phone);

      // 🔹 Upsert contacts scoped by (phone, businessId) composite unique
      if (validContacts.length > 0) {
        // BATCHING: Process in chunks
        const BATCH_SIZE = 50;
        for (let i = 0; i < validContacts.length; i += BATCH_SIZE) {
          const batch = validContacts.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map((contact) =>
              this.prisma.contact.upsert({
                where: {
                  phone_businessId: {
                    phone: contact.phone,
                    businessId: businessId,
                  },
                },
                update: {
                  firstName: contact.firstName,
                  lastName: contact.lastName,
                  city: contact.city,
                  country: contact.country,
                },
                create: {
                  phone: contact.phone,
                  firstName: contact.firstName,
                  lastName: contact.lastName,
                  city: contact.city,
                  country: contact.country,
                  businessId: businessId,
                },
              }),
            ),
          );
        }
      }

      //  Fetch contact ids restricted to THIS business
      let assignedCount = 0;
      if (validContacts.length > 0) {
        const contacts = await this.prisma.contact.findMany({
          where: {
            phone: { in: validContacts.map((c) => c.phone) },
            businessId: businessId,
          },
          select: { id: true, phone: true },
        });

        const contactIdMap = new Map(contacts.map((c) => [c.phone, c.id]));

        const contactOnGroups = validContacts
          .map((row) => {
            const id = contactIdMap.get(row.phone);
            if (!id) return null;
            return {
              contactId: id,
              groupId: group.id,
            };
          })
          .filter(
            (item): item is { contactId: string; groupId: string } =>
              item !== null,
          );

        if (contactOnGroups.length > 0) {
          await this.prisma.contactOnGroup.createMany({
            data: contactOnGroups,
          });
          assignedCount = contactOnGroups.length;
        }
      }

      const fileStats = fs.statSync(file.path);
      await this.prisma.importHistory.create({
        data: {
          fileName: file.originalname,
          businessId: businessId,
          importedById: userId,
          groupId: group.id,
        },
      });

      return {
        message: `Processed file. Imported: ${assignedCount}, Skipped: ${skippedRows.length}`,
        group,
        totalParsed: rows.length,
        importedCount: assignedCount,
        skippedCount: skippedRows.length,
        skippedRows,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(error.message);
    } finally {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }

  // --- Find one group ---
  /*async findOne(id: string) {
    const group = await this.prisma.group.findUnique({
      where: { id },
      include: {
        contacts: {
          include: {
            contact: true,
          },
        },
      }
    });
    if (!group) throw new NotFoundException(`Group with id ${id} not found`);
    return group;
  }*/
  async findOne(id: string) {
    await this.validateObjectId(id, 'Group ID', 'group');
    const group = await this.prisma.group.findFirst({
      where: {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      } as any,
      include: {
        contacts: {
          include: {
            contact: true,
          },
        },
      },
    });
    if (!group) throw new NotFoundException(`Group with id ${id} not found`);
    return group;
  }

  // --- Update a group ---
  async update(id: string, updateGroupDto: UpdateGroupDto) {
    await this.validateObjectId(id, 'Group ID', 'group');
    return this.prisma.group.update({ where: { id }, data: updateGroupDto });
  }

  // --- Delete a group ---
  async remove(id: string) {
    await this.validateObjectId(id, 'Group ID', 'group');
    return this.prisma.group.update({
      where: { id },
      data: { deletedAt: new Date() } as any,
    });
  }

  async exportGroupToCsv(
    id: string,
    res: Response,
    tenantId: string,
    exportingUserId?: string,
  ) {
    await this.validateObjectId(id, 'Group ID', 'group');
    await this.validateObjectId(tenantId, 'Tenant ID', 'tenant');
    if (exportingUserId) {
      await this.validateObjectId(exportingUserId, 'User ID', 'user');
    }

    const group = await this.prisma.group.findUnique({
      where: { id },
      include: {
        contacts: {
          include: {
            contact: {
              select: {
                firstName: true,
                lastName: true,
                phone: true,
                email: true,
                city: true,
                country: true,
              },
            },
          },
        },
      },
    });

    if (!group) throw new NotFoundException(`Group with id ${id} not found`);
    if (!group.contacts || group.contacts.length === 0)
      throw new BadRequestException('No contacts to export in this group');

    const contactData = group.contacts.map((c) => ({
      firstName: c.contact.firstName,
      lastName: c.contact.lastName,
      phone: c.contact.phone ? `="${c.contact.phone}"` : '',
      email: c.contact.email,
      city: c.contact.city,
      country: c.contact.country,
    }));

    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

    const fileName = `${group.name.replace(/\s+/g, '-')}.csv`;
    const filePath = path.join(exportDir, fileName);
    const ws = fs.createWriteStream(filePath);

    await new Promise<void>((resolve, reject) => {
      fastcsv
        .write(contactData, { headers: true })
        .on('finish', resolve)
        .on('error', reject)
        .pipe(ws);
    });

    try {
      await this.prisma.exportHistory.create({
        data: {
          fileName,
          status: 'completed',
          exportedById: exportingUserId ?? '',
          groupId: id,
          businessId: tenantId,
        },
      });
    } catch (err) {
      // Don't fail the response if history write fails; log for debugging
      console.error('Failed to write exportHistory record:', err);
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const filestream = fs.createReadStream(filePath);
    filestream.pipe(res);

    filestream.on('end', () => {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (error) {
        console.error('Error deleting export file:', error);
      }
    });

    filestream.on('error', (err) => {
      console.error('Error streaming export file:', err);
      // attempt to delete file
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (e) {
        console.error('Error deleting export file after stream error:', e);
      }
    });
  }

  // --- GET EXPORT HISTORY ---
  async getExportHistory(tenantId: string, exportingUserId?: string) {
    await this.validateObjectId(tenantId, 'Tenant ID', 'tenant');
    if (exportingUserId)
      await this.validateObjectId(exportingUserId, 'User ID', 'user');

    try {
      // fetch export history and include relations to avoid extra queries
      const exportHistory = await this.prisma.exportHistory.findMany({
        where: { businessId: tenantId, exportedById: exportingUserId },
        orderBy: { createdAt: 'desc' },
        include: {
          exportedBy: true, // will be null if not set
          group: {
            select: { id: true, name: true },
          },
          // include conversation if you want more details (optional)
          conversation: {
            select: { id: true },
          },
        },
      });

      const exportHistoryWithExtras = exportHistory.map((item) => {
        const groupName = item.group?.name ?? null;

        const exportedBy = item.exportedBy ?? null;

        return {
          id: item.id,
          fileName: item.fileName,
          groupName,
          createdAt: item.createdAt,
          status: item.status ?? 'Completed',
          exportedBy, // full user object or null
          conversationId: item.conversationId ?? null,
          fileUrl: (item as any).fileUrl ?? null, // add if you store fileUrl in schema
          size: (item as any).size ?? null, // add if you store size in schema
        };
      });

      return exportHistoryWithExtras;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  // --- GET IMPORT HISTORY ---
  async getImportHistory(tenantId: string) {
    await this.validateObjectId(tenantId, 'Tenant ID', 'tenant');

    try {
      const importHistory = await this.prisma.importHistory.findMany({
        orderBy: { createdAt: 'desc' },
        where: { businessId: tenantId },
      });

      return importHistory.map((item) => ({
        id: item.id,
        fileName: item.fileName,
        createdAt: item.createdAt,
        status: 'Completed',
        importedBy: item.importedById,
      }));
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  async exportConversationsToCsv(
    exportingUserId: string,
    contactIdToExport: string,
    tenant: string,
    res,
  ): Promise<void> {
    try {
      console.log(contactIdToExport, exportingUserId, tenant);
      await this.validateObjectId(
        contactIdToExport,
        'Contact ID to export',
        'contact',
      );
      await this.validateObjectId(exportingUserId, 'Exporting User Id', 'user');

      // 1) Load user to obtain phone number
      // NOTE: adapt 'user' to your actual user model if it's named differently.
      const user = await this.prisma.contact.findUnique({
        where: { id: contactIdToExport },
        select: { id: true, phone: true, firstName: true, lastName: true },
      });
      if (!user) {
        res.status(404).json({ message: 'User not found' });
        return;
      }

      const userPhone = user.phone;
      if (!userPhone) {
        res.status(400).json({ message: 'User has no phone number' });
        return;
      }

      const convWhere: any = {
        phoneNumber: userPhone,
      };
      if (tenant) {
        convWhere.businessId = tenant;
      }

      const conversations = await this.prisma.conversation.findMany({
        where: convWhere,
        orderBy: { createdAt: 'asc' }, // conversations ordered by creation (optional)
        include: {
          messages: {
            orderBy: { createdAt: 'asc' }, // messages ordered oldest -> newest
          },
        },
      });

      if (!conversations || conversations.length === 0) {
        res
          .status(404)
          .json({ message: `No conversations found for user ${userPhone}` });
        return;
      }

      // CSV header
      const headers = [
        'conversationId',
        'conversationCustomerName',
        'conversationPhoneNumber',
        'messageId',
        'timestamp',
        'direction',
        'senderId',
        'content',
        'mediaUrl',
        'mediaType',
      ];

      // helper to escape csv fields
      const escapeCsv = (value: any): string => {
        if (value === null || value === undefined) return '';
        const s = String(value);
        if (/[",\r\n]/.test(s)) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };

      // Prepare filename
      const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
      const namePart = fullName ? fullName.replace(/\s+/g, '-') : 'user';
      const phonePart = (userPhone || contactIdToExport).replace(/\s+/g, '-');
      const filename = `${namePart}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`,
      );

      // Stream header row
      res.write(headers.join(',') + '\r\n');

      // Iterate conversations and their messages and write rows as we go
      for (const conv of conversations) {
        const convId = conv.id;
        const convCustomerName = conv.customerName ?? '';
        const convPhoneNumber = conv.phoneNumber ?? '';

        // If no messages, still write a blank message row (optional). Here we skip empty conversation rows.
        if (!conv.messages || conv.messages.length === 0) {
          // Optionally write a row to mark conversation with no messages:
          // const emptyRow = [
          //   escapeCsv(convId),
          //   escapeCsv(convCustomerName),
          //   escapeCsv(convPhoneNumber),
          //   '', '', '', '', '', '', '',
          // ];
          // res.write(emptyRow.join(',') + '\r\n');
          continue;
        }

        for (const msg of conv.messages) {
          const ts = msg.createdAt ? new Date(msg.createdAt).toISOString() : '';
          const row = [
            escapeCsv(convId),
            escapeCsv(convCustomerName),
            escapeCsv(convPhoneNumber ? `="${convPhoneNumber}"` : ''),
            escapeCsv(msg.id),
            escapeCsv(ts),
            escapeCsv(msg.direction),
            escapeCsv(msg.senderId ?? ''),
            escapeCsv(msg.content ?? ''),
            escapeCsv(msg.mediaUrl ?? ''),
            escapeCsv(msg.mediaType ?? ''),
          ];
          res.write(row.join(',') + '\r\n');
        }
      }

      // End the stream
      res.end();

      // OPTIONAL: create export history record
      try {
        await this.prisma.exportHistory.create({
          data: {
            businessId: tenant ?? conversations[0].businessId,
            fileName: filename,
            status: 'completed',
            exportedById: exportingUserId,
            conversationId: conversations[0].id,
          },
        });
      } catch (historyError) {
        console.error('Failed to create export history record:', historyError);
      }
    } catch (error) {
      try {
        if (!res.headersSent) {
          console.log(error);
          res.status(500).json({
            message:
              error instanceof Error ? error.message : 'Internal server error',
          });
        } else {
          // if headers were sent, make sure to end the response
          res.end();
        }
      } catch (e) {
        // nothing further to do
      }
    }
  }
}
