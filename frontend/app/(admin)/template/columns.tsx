"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Template } from "./types";

export const columns: ColumnDef<Template>[] = [
  {
    accessorKey: "templateId",
    header: "Template ID",
  },
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "language",
    header: "Language",
  },
  {
    accessorKey: "category",
    header: "Category",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <span
        className={`px-2 py-1 rounded text-xs font-medium ${
          row.original.status === "published"
            ? "bg-green-100 text-green-700"
            : "bg-yellow-100 text-yellow-700"
        }`}
      >
        {row.original.status}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
  },
  {
    accessorKey: "updatedAt",
    header: "Updated",
    cell: ({ row }) => new Date(row.original.updatedAt).toLocaleString(),
  },
];
