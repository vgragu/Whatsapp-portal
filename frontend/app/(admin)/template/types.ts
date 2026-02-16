export type ComponentBlock = {
  type: string;
  content?: string;
  value?: string;
};

export type Template = {
  id: string;
  templateId: string;
  name: string;
  language: string;
  category: string;
  status: string;
  body: string;
  components: ComponentBlock[];
  createdAt: string;
  updatedAt: string;
};
