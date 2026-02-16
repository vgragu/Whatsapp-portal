"use client";

import api from "@/lib/api";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Node } from "reactflow";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectValue,
  SelectItem,
} from "@/components/ui/select";
import { useTenantStore } from "@/app/store/tenantStore";

interface Template {
  id: string;
  name: string;
  status: string;
  components: any[];
}

interface Props {
  data: any;
  onChange: (field: string, value: any) => void;
  otherNodes?: Node[];
}

export default function TemplateNodeEditor({ data, onChange, otherNodes = [] }: Props) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(false);
  const { id } = useParams();
  const { selectedTenant } = useTenantStore();

  useEffect(() => {
    async function fetchTemplates() {
      try {
        setLoading(true);
        const res = await api.get(`/template-db/business/${selectedTenant?.id}`);
        const allTemplates = res.data || [];

        const usedTemplateIds = otherNodes
          .filter((n) => n.type === "template" && n.data?.templateData?.templateId)
          .map((n) => n.data.templateData.templateId);

        const approved = allTemplates.filter(
          (t: Template) =>
            t.status === "APPROVED" &&
            (t.id === data.templateData?.templateId || !usedTemplateIds.includes(t.id))
        );

        setTemplates(approved);
      } catch (err) {
        console.error("Failed to fetch templates", err);
      } finally {
        setLoading(false);
      }
    }

    fetchTemplates();
  }, [id, selectedTenant, otherNodes, data.templateData?.templateId]);

  const handleChange = (value: string) => {
    const selected = templates.find((t) => t.id === value);
    if (!selected) return;

    onChange("templateData", {
      templateId: selected.id,
      name: selected.name,
      components: selected.components,
    });
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Select Template Message</label>

      <Select
        value={data.templateData?.templateId || ""}
        onValueChange={handleChange}
        disabled={loading}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select a template" />
        </SelectTrigger>

        <SelectContent>
          {templates.length === 0 && !loading && (
            <div className="text-center text-sm text-muted-foreground py-2">
              No templates found
            </div>
          )}

          {templates.map((template) => (
            <SelectItem key={template.id} value={template.id}>
              {template.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {loading && (
        <p className="text-xs text-muted-foreground">Loading templates...</p>
      )}
    </div>
  );
}
