"use client";
import * as React from "react";
import axios from "axios";
import Link from "next/link";
import { FaSpinner } from "react-icons/fa";
import { getPaginationRowModel } from "@tanstack/react-table";
import { DataTablePagination } from "@/components/template/data-table-pagination";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
  VisibilityState,
} from "@tanstack/react-table";
import { ArrowUpDown, ChevronDown, MoreHorizontal } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useState } from "react";
import { useTenantStore } from "@/app/store/tenantStore";
import api from "@/lib/api";

// Define the type of one row
export type Template = {
  id: string;
  templateId: string;
  name: string;
  language: string;
  category: string;
  status: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  components: {
    [x: string]: any;
    type: string;
    content?: string;
    text?: string;
    value?: string;
    buttons?: { text: string }[];
  }[];
};
export default function DataTableDemo() {
  const router = useRouter();
  const [businessId, setBusinessId] = useState("");
  const { selectedTenant } = useTenantStore();
  const [open, setOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(
    null
  );
  const handlePreview = (template: Template) => {
    setSelectedTemplate(template);
    setOpen(true);
  };

  // React.useEffect(() => {
  //   setBusinessId(selectedTenant?.id || "");
  //   console.log(businessId);
  // }, [selectedTenant]);

  React.useEffect(() => {
    const id = selectedTenant?.id || "";
    setBusinessId(id);
    console.log(id); // correct value immediately
  }, [selectedTenant]);

  const columns: ColumnDef<Template>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },

    {
      accessorKey: "name",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <ArrowUpDown />
        </Button>
      ),
      cell: ({ row }) => <div>{row.getValue("name")}</div>,
    },
    {
      accessorKey: "language",
      header: "Language",
      cell: ({ row }) => <div>{row.getValue("language")}</div>,
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => <div>{row.getValue("category")}</div>,
    },
    {
      accessorKey: "components",
      header: "Preview",
      cell: ({ row }) => {
        const components = row.getValue("components") as Template["components"];
        const preview = (text: string, length = 20) =>
          text.length > length ? text.slice(0, length) + "..." : text;
        const texts = components
          .flatMap((c) => {
            if (c.content) return preview(c.content);
            if (c.text) return preview(c.text);
            if (c.type === "BUTTONS" && c.buttons)
              return c.buttons.map((b) => preview(b.text || ""));
            return [];
          })
          .filter(Boolean);

        return (
          <div className="list_temp_color whitespace-pre-line w-40 text-center text-white">
            <button
              onClick={() => handlePreview(row.original)}
              className="text-white"
            >
              {renderPreview(texts.join(" • "))}
            </button>
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      enableSorting: true, // 👈 REQUIRED
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Created At
          <ArrowUpDown className="ml-2" />
        </Button>
      ),
      cell: ({ row }) => {
        const raw = row.getValue("createdAt");
        const date = new Date(raw as string);

        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, "0");
        const dd = String(date.getDate()).padStart(2, "0");

        let hours = date.getHours();
        const minutes = String(date.getMinutes()).padStart(2, "0");
        const ampm = hours >= 12 ? "PM" : "AM";
        hours = hours % 12 || 12;

        return <div>{`${yyyy}-${mm}-${dd} ${hours}.${minutes}${ampm}`}</div>;
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const value = row.getValue("status") as string;

        let label = value;
        let bg = "";

        switch (value) {
          case "APPROVED":
            label = "Approved";
            bg = "bg-green-600";
            break;

          case "REJECTED":
            label = "Rejected";
            bg = "bg-red-600";
            break;

          case "PENDING":
            label = "Under Review";
            bg = "bg-yellow-500 text-black"; // better contrast
            break;

          default:
            label = String(value);
            bg = "bg-gray-500";
        }

        return (
          <div
            className={`px-3 py-1 rounded-full text-white text-sm font-medium inline-block ${bg}`}
            style={{ textTransform: "capitalize" }}
          >
            {label}
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const template = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                className="text-red-600"
                onClick={async () => {
                  if (
                    !confirm("Are you sure you want to delete this template?")
                  )
                    return;

                  try {
                    const res = await api.patch(
                      `${process.env.NEXT_PUBLIC_API_URL}/template-db/${template.id}/delete`
                    );
                    setData((prev) => prev.filter((t) => t.id !== template.id));

                    toast.success(
                      res.data.message || "Template deleted successfully"
                    );

                    router.refresh(); // refresh server data
                  } catch (error) {
                    console.error(error);
                    alert("Failed to delete template");
                  }
                }}
              >
                Delete Template
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setSelectedTemplate(template); // ✅ store row
                  setOpen(true); // ✅ open dialog
                }}
              >
                View details
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
  const [data, setData] = React.useState<Template[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api
      //.get<Template[]>(`${process.env.NEXT_PUBLIC_API_URL}/template-db/business/${businessId}`)
      .get<Template[]>(
        `${process.env.NEXT_PUBLIC_API_URL}/template-db/business/${businessId}`
      )
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [businessId]);

  const [sorting, setSorting] = useState([{ id: "createdAt", desc: true }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),

    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      pagination: {
        pageIndex: 0,
        pageSize: 10,
      },
    },

    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },

    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
  });

  function renderPreview(html: string) {
    if (!html) return null;

    // highlight placeholders {{1}}, {{2}}, etc.
    const replaced = html.replace(/{{(\d+)}}/g, (match) => {
      return `<span class="bg-yellow-200 text-black px-1 rounded">${match}</span>`;
    });

    return (
      <div
        className="whitespace-pre-wrap text-sm text-black"
        dangerouslySetInnerHTML={{ __html: replaced }}
      />
    );
  }

  const renderWhatsAppPreview = (components: Template["components"]) => {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-6"></div>
        <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden mx-auto">
          <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden mx-auto">
            <div className="col-span-4">
              <div className="sticky top-6">
                <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden">
                  {/* Header bar */}
                  <div className="bg-[#075E54] text-white px-4 py-2 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/20" />
                    <div className="flex-1 text-center font-semibold">
                      Nibav Lifts
                    </div>
                  </div>
                  <div className="border w-80 rounded-lg bg-white shadow-md text-sm font-sans mt-7 mx-2 h-[300px] overflow-y-scroll">
                    {components.map((c, idx) => {
                      if (c.type === "HEADER") {
                        const mediaSrc = `${process.env.NEXT_PUBLIC_BACKENDURL}/uploads/`;
                        if (
                          c.format === "IMAGE" &&
                          c.example?.header_handle?.[0]
                        ) {
                          return (
                            <img
                              key={idx}
                              src={`${mediaSrc}${c.example?.header_handle?.[0]}`}
                              alt="Header"
                              className="w-full rounded-t-lg h-[236px] object-contain"
                            />
                          );
                        }
                        if (
                          c.format === "VIDEO" &&
                          c.example?.header_handle?.[0]
                        ) {
                          return (
                            <video
                              key={idx}
                              src={`${mediaSrc}${c.example?.header_handle?.[0]}`}
                              controls
                              className="w-full rounded-t-lg"
                            />
                          );
                        }
                        if (c.format === "TEXT") {
                          return (
                            <div className="font-semibold mb-2 px-3 pt-5 text-black">
                              {c.text}
                            </div>
                          );
                        }
                      }
                      if (c.type === "BODY") {
                        return (
                          <div
                            key={idx}
                            className="p-3 whitespace-pre-line text-gray-900 break-words"
                          >
                            {renderPreview(c.text as string)}
                          </div>
                        );
                      }

                      if (c.type === "FOOTER") {
                        return (
                          <div
                            key={idx}
                            className="px-3 pb-2 text-gray-500 text-xs"
                          >
                            {c.text}
                          </div>
                        );
                      }

                      if (c.type === "BUTTONS" && c.buttons) {
                        return (
                          <div key={idx} className="border-t flex flex-col">
                            {c.buttons.map((b, bi) => (
                              <button
                                key={bi}
                                className="text-green-600 font-medium px-3 py-2 text-left hover:bg-gray-100"
                              >
                                {b.text}
                              </button>
                            ))}
                          </div>
                        );
                      }

                      return null;
                    })}
                  </div>
                  <div className="p-3">
                    <input
                      className="w-full border rounded p-2"
                      placeholder="Type a message"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading)
    return (
      <div className="absolute top-20 left-1/2 -translate-x-1/2">
        <FaSpinner className="animate-spin text-3xl text-gray-700" />
      </div>
    );

  return (
    <>
      <div className="container mx-autocontainer mx-auto px-15">
        {/* Search + Column selector */}
        <div className="flex items-center gap-4 py-4">
          <Input
            placeholder="Filter by name..."
            value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("name")?.setFilterValue(event.target.value)
            }
            className="max-w-sm"
          />

          {/* Filters */}
          <div className="flex items-center gap-4 py-4">
            <Select
              onValueChange={(value) =>
                table
                  .getColumn("status")
                  ?.setFilterValue(value === "all" ? undefined : value)
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="APPROVED">APPROVED</SelectItem>
                <SelectItem value="PENDING">PENDING</SelectItem>
                <SelectItem value="REJECTED">REJECTED</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button asChild className="dark">
            <Link href="/template/create">Create Template</Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="ml-auto">
                Columns <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    No results.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <div className="p-4 pt-0">
            <DataTablePagination table={table} />
          </div>
        </div>

        {/* Selection info */}
        <div className="flex items-center justify-end space-x-2 py-4">
          <div className="text-muted-foreground flex-1 text-sm">
            {table.getFilteredSelectedRowModel().rows.length} of{" "}
            {table.getFilteredRowModel().rows.length} row(s) selected.
          </div>
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[900px]">
          <DialogHeader>
            <DialogTitle>Template Preview</DialogTitle>
          </DialogHeader>

          {selectedTemplate ? (
            <div className="space-y-2">
              {/* <p><strong>ID:</strong> {selectedTemplate.id}</p>
        <p><strong>Name:</strong> {selectedTemplate.name}</p>
        <p><strong>Status:</strong> {selectedTemplate.status}</p>
        <p><strong>Language:</strong> {selectedTemplate.language}</p> */}
              {renderWhatsAppPreview(selectedTemplate.components)}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No template selected</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
