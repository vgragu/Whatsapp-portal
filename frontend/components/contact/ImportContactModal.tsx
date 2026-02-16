"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";
import { AlertCircle, CheckCircle, FileWarning } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { COUNTRIES } from "@/lib/countries";

interface SkippedRow {
  row: number;
  missing: string[];
  data: any;
}

interface ImportResult {
  message: string;
  importedCount: number;
  skippedCount: number;
  skippedRows: SkippedRow[];
}

export default function ImportContactModal({
  open,
  setOpen,
  onSuccess,
}: {
  open: boolean;
  setOpen: (val: boolean) => void;
  onSuccess: () => void;
}) {
  const [channel, setChannel] = useState("whatsapp");
  const { selectedTenant } = useTenantStore();
  const [countryMode, setCountryMode] = useState("single");
  const [country, setCountry] = useState("");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const resetState = () => {
    setFile(null);
    setName("");
    setImportResult(null);
    setCountry("");
    setCountryMode("single");
  };

  const handleClose = () => {
    setOpen(false);
    resetState();
  };

  const handleDone = () => {
    setOpen(false);
    resetState();
    onSuccess();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name) {
      toast.error("Please provide both a file and contact list name.");
      return;
    }

    if (countryMode === "single" && !country) {
      toast.error("Please select a country.");
      return;
    }

    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      toast.error("Please upload a .csv or .xlsx file only.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("tenant", selectedTenant?.id ?? "");
    formData.append("name", name);
    formData.append("channel", channel);
    formData.append("countryMode", countryMode);
    formData.append("country", country);
    try {
      setLoading(true);
      const res = await api.post("/group/create-with-csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = res.data;

      // Always set import result so we can see the modal with details
      setImportResult(data);

      if (data.importedCount > 0) {
        toast.success(data.message || "Contact list uploaded successfully!");
        // If everything is perfect (no skips), maybe we want to auto-close?
        // But the user might want to see the summary.
        // Let's keep the user in the modal if there are skipped rows.
        if (data.skippedCount === 0) {
          handleDone();
        } else {
          toast.warning(
            `Imported with warnings: ${data.skippedCount} rows skipped.`,
          );
        }
      } else {
        // portedCount is 0
        toast.warning(
          "No contacts were imported. Please check the skipped rows.",
        );
      }
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || err.message || "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-7xl">
          <DialogHeader className="pb-4 mb-4">
            <DialogTitle className="text-2xl font-bold text-gray-100">
              {importResult ? "Import Results" : "Import Contact List"}
            </DialogTitle>
          </DialogHeader>

          {!importResult ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Channel */}
              <div>
                <Label className="mb-2 block text-sm text-gray-300">
                  Channel
                </Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger className="">
                    <SelectValue placeholder="Select channel" />
                  </SelectTrigger>
                  <SelectContent className="text-white">
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Country Mode */}
              <div>
                <Label className="mb-2 block text-sm text-gray-300">
                  User Country List
                </Label>
                <RadioGroup
                  value={countryMode}
                  onValueChange={setCountryMode}
                  className="flex gap-8"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="single" id="single" />
                    <Label htmlFor="single">Single Country</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="multiple" id="multiple" />
                    <Label htmlFor="multiple">Multiple Countries</Label>
                  </div>
                </RadioGroup>
              </div>

              {/* Country */}
              {countryMode === "single" && (
                <div>
                  <Label className="mb-2 block text-sm text-gray-300">
                    Country
                  </Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger className="">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="">
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.name} (+{c.dialCode})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* File Upload */}
              <div>
                <Label className="mb-2 block text-sm text-gray-300">
                  Upload
                </Label>
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setFile(f);
                  }}
                  className="block w-full text-sm text-gray-200 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/80 cursor-pointer file:cursor-pointer rounded-lg border border-neutral-700"
                />

                {file && (
                  <p className="text-xs text-primary mt-2">
                    Selected file: {file.name}
                  </p>
                )}
                <div className="text-sm text-gray-400 mt-2 space-y-2">
                  <ul className="list-disc ml-5 space-y-1">
                    <li>
                      Upload a valid <strong>.xlsx</strong> or{" "}
                      <strong>.csv</strong> file. Download sample:{" "}
                      <a
                        href="/samples/Sample_ContactList_File.xlsx"
                        download
                        className="text-blue-400 underline"
                      >
                        xlsx
                      </a>{" "}
                      |{" "}
                      <a
                        href="/samples/Sample_ContactList_File.csv"
                        download
                        className="text-blue-400 underline"
                      >
                        csv
                      </a>
                    </li>
                    <li>
                      File must include a header row. <code>phone_no</code> is
                      required. Other headers can be{" "}
                      <code>attribute_name||type</code> (e.g.{" "}
                      <code>amount_paid||NUMBER</code>).
                    </li>
                  </ul>
                </div>
              </div>

              {/* Contact List Name */}
              <div>
                <Label className="mb-2 block text-sm text-gray-300">
                  Group Name
                </Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter group name"
                  className="text-gray-200"
                />
              </div>

              {/* Footer */}
              <DialogFooter className="pt-6 border-t border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  className="text-gray-200"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={loading} className="text-white">
                  {loading ? "Uploading..." : "Save"}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col gap-4">
                {importResult.importedCount > 0 && (
                  <div className="flex items-center gap-3 bg-zinc-800/50 p-4 rounded-lg border border-zinc-700">
                    <CheckCircle className="text-green-500 w-6 h-6" />
                    <div>
                      <h3 className="font-semibold text-white">
                        Import Completed
                      </h3>
                      <p className="text-sm text-zinc-400">
                        Successfully imported {importResult.importedCount}{" "}
                        contacts.
                      </p>
                    </div>
                  </div>
                )}

                {importResult.skippedCount > 0 && (
                  <div className="flex items-center gap-3 bg-yellow-500/10 p-4 rounded-lg border border-yellow-500/20">
                    <FileWarning className="text-yellow-500 w-6 h-6" />
                    <div>
                      <h3 className="font-semibold text-yellow-500">
                        Skipped Rows ({importResult.skippedCount})
                      </h3>
                      <p className="text-sm text-zinc-400">
                        The following rows were skipped due to validation errors
                        or missing required fields.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {importResult.skippedCount > 0 && (
                <div className="border border-zinc-700 rounded-md bg-zinc-800/30">
                  <ScrollArea className="h-[300px]">
                    <Table>
                      <TableHeader className="bg-zinc-800 sticky top-0">
                        <TableRow className="border-zinc-700 hover:bg-zinc-800">
                          <TableHead className="w-[80px] text-zinc-300">
                            Row #
                          </TableHead>
                          <TableHead className="w-[450px] text-zinc-300">
                            Errors / Missing Fields
                          </TableHead>
                          <TableHead className="text-zinc-300">
                            Data Preview
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {importResult.skippedRows.map((row, i) => (
                          <TableRow
                            key={i}
                            className="border-zinc-700 hover:bg-zinc-700/50"
                          >
                            <TableCell className="font-mono text-zinc-400">
                              {row.row}
                            </TableCell>
                            <TableCell className="w-[450px]">
                              <div className="flex gap-1 flex-wrap">
                                {row.missing.map((field, j) => (
                                  <span
                                    key={j}
                                    className="px-2 py-0.5 rounded text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20 whitespace-nowrap"
                                  >
                                    {field}
                                  </span>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="text-zinc-400 text-xs">
                              <div className="flex flex-wrap gap-x-3 gap-y-1">
                                {Object.entries(row.data)
                                  .slice(0, 4)
                                  .map(([k, v]) => {
                                    const formatValue = (val: any) => {
                                      if (!val) return "";
                                      const s = String(val);
                                      // Check for scientific notation like 9.123E+11
                                      if (/^[0-9.]+e[+-]?[0-9]+$/i.test(s)) {
                                        const num = Number(val);
                                        if (!Number.isNaN(num)) {
                                          return num.toLocaleString(
                                            "fullwide",
                                            {
                                              useGrouping: false,
                                            },
                                          );
                                        }
                                      }
                                      return s;
                                    };
                                    const displayVal = formatValue(v);

                                    return (
                                      <span
                                        key={k}
                                        className="inline-flex items-center gap-1"
                                      >
                                        <span className="text-zinc-500">
                                          {k}:
                                        </span>
                                        <span
                                          className="text-zinc-300 font-medium max-w-[250px] truncate block"
                                          title={displayVal}
                                        >
                                          {displayVal || (
                                            <span className="text-zinc-600 italic">
                                              empty
                                            </span>
                                          )}
                                        </span>
                                      </span>
                                    );
                                  })}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>
              )}

              <DialogFooter className="pt-6 border-t border-zinc-800">
                <Button
                  onClick={handleDone}
                  className="text-white w-full sm:w-auto bg-blue-600 hover:bg-blue-700"
                >
                  Done
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
