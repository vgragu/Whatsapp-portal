"use client";

import { useContext, useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { HeaderTitleContext } from "@/components/header-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Plus,
  Settings,
  Play,
  Pause,
  LoaderIcon,
  Trash,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  Connection,
  BackgroundVariant,
  getConnectedEdges,
  getIncomers,
  getOutgoers,
  ReactFlowInstance,
} from "reactflow";
import "reactflow/dist/style.css";
import NodeSidebar from "@/components/BotBuilder/NodeSideBar";
import { nodeTypes } from "@/components/BotBuilder/NodeTypes";
import DeletableEdge from "@/components/BotBuilder/DeletableEdge";
import { Separator } from "@/components/ui/separator";
import api from "@/lib/api";
import AddFlowDialog from "@/components/BotBuilder/AddFlowDialog";
import FlowPreview from "@/components/BotBuilder/FlowPreview";
import { BackButton } from "@/components/ui/backbutton";
import Link from "next/link";
import { useTenantStore } from "@/app/store/tenantStore";
import { toast } from "sonner";
import { DeleteConfirmationDialog } from "@/components/BotBuilder/Modals/DeleteConfirmationDialog";
import useRedirectOnTenantChange from "@/hooks/useRedirectOnTenantChange";

interface Bot {
  id: string;
  name: string;
  status: boolean;
  businessId: string;
}

interface Flow {
  id: string;
  flowName: string;
  flowJson: any;
  status: boolean;
}

const initialNodes = [
  {
    id: "start",
    type: "input",
    data: { label: "Start" },
    position: { x: 100, y: 50 },
    style: { border: "1px solid #777", padding: 10, borderRadius: 5 },
  },
];

const initialEdges: any[] = [];

const availableNodes = [
  {
    type: "message",
    label: "Message Node",
    defaultData: { text: "New message" },
  },
  {
    type: "messageOptions",
    label: "Message With Options",
    defaultData: { options: [] },
  },
  { type: "image", label: "Image Node", defaultData: { url: "" } },
  { type: "document", label: "Document Node", defaultData: { url: "" } },
  { type: "audio", label: "Audio Node", defaultData: { url: "" } },
  { type: "video", label: "Video Node", defaultData: { url: "" } },
  {
    type: "template",
    label: "Template Message",
    defaultData: { templateData: "" },
  },
  {
    type: "trigger",
    label: "Trigger Another Flow",
    defaultData: { flowData: {}, currentFlowId: "" },
  },
  {
    type: "userInput",
    label: "User Input Node",
    defaultData: {
      label: "Enter your name",
      fieldName: "name",
    },
  },
  {
    type: "decision",
    label: "Decision Node",
    defaultData: { conditions: [] },
  },
];

const edgeTypes = {
  deletable: DeletableEdge,
};

const BotBuilderPage = () => {
  const { setTitle } = useContext(HeaderTitleContext);
  const { id } = useParams();
  const { selectedTenant } = useTenantStore();
  const [bot, setBot] = useState<Bot>({
    id: "",
    name: "",
    status: false,
    businessId: "",
  });
  const [flows, setFlows] = useState<Flow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFlow, setSelectedFlow] = useState<Flow | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [addFlowOpen, setAddFlowOpen] = useState(false);
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [flowToDelete, setFlowToDelete] = useState<Flow | null>(null);
  const [flowStatusChange, setFlowStatusChange] = useState(false);
  const [flowToToggle, setFlowToToggle] = useState<Flow | null>(null);
  const [deletingFlow, setDeletingFlow] = useState(false);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);

  useRedirectOnTenantChange("/bots");

  useEffect(() => {
    const fetchBotFlows = async () => {
      try {
        const res = await api.get(`bot-flows/${id}`);
        setBot(res.data);
        setFlows(res.data.flows);
        if (res.data.length > 0 && res.data[0].bot) {
          setTitle(res.data[0].bot.name);
        } else {
          setTitle("Flow Builder");
        }

        if (res.data.length > 0) {
          setSelectedFlow(res.data[0]);
          if (res.data[0].flowJson && res.data[0].flowJson.nodes) {
            const validatedNodes = res.data[0].flowJson.nodes.map(
              (node: any) => ({
                ...node,
                position: node.position || { x: 0, y: 0 },
                data: node.data || {},
              })
            );
            setNodes(validatedNodes);
            const loadedEdges = res.data[0].flowJson.edges || initialEdges;
            setEdges(
              loadedEdges.map((edge: any) => ({ ...edge, type: "deletable" }))
            );
          } else {
            setNodes(initialNodes);
            setEdges(initialEdges);
          }
        }
      } catch (err: any) {
        if (err?.response?.status == 401) {
          toast.error("You don't have access.");
        }
        setTitle("Flow Builder");
      } finally {
        setLoading(false);
      }
    };

    fetchBotFlows();
  }, [id, setTitle, selectedFlow]);

  useEffect(() => {
    if (selectedFlow?.flowJson) {
      const validatedNodes = (selectedFlow.flowJson.nodes || initialNodes).map(
        (node: any) => {
          const sanitizedData = JSON.parse(JSON.stringify(node.data || {}));
          if (node.type === "trigger") {
            sanitizedData.currentFlowId = selectedFlow.id;
          }
          return {
            ...node,
            position: node.position || { x: 0, y: 0 },
            data: sanitizedData,
          };
        }
      );

      setNodes(validatedNodes);
      const loadedEdges = selectedFlow.flowJson.edges || initialEdges;
      setEdges(
        loadedEdges.map((edge: any) => ({ ...edge, type: "deletable" }))
      );
      setSelectedNode(null);
    } else {
      setNodes(initialNodes);
      setEdges(initialEdges);
    }
  }, [selectedFlow?.id, setNodes, setEdges]);

  const filteredFlows = flows && flows.filter((flow) =>
    flow.flowName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddFlow = async (flowData: {
    flowName: string;
    status: boolean;
  }) => {
    setCreatingFlow(true);
    try {
      const newFlow = {
        flowName: flowData.flowName,
        status: flowData.status,
        botId: id,
        flowJson: {
          nodes: initialNodes,
          edges: initialEdges,
        },
      };

      const response = await api.post("/bot-flows", newFlow);

      setFlows((prevFlows) => [...prevFlows, response.data.data]);
      setSelectedFlow(response.data.data);
      setAddFlowOpen(false);
      toast.success(`${flowData.flowName} Created Successfully`);
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message;
      if (Array.isArray(errorMessage)) {
        errorMessage.forEach((msg: string) => toast.error(msg));
      } else {
        toast.error(errorMessage || "Failed to create flow");
      }
    } finally {
      setCreatingFlow(false);
    }
  };

  const onConnect = useCallback(
    (params: Edge | Connection) => {
      setEdges((eds) => {
        return addEdge({ ...params, type: "deletable", animated: true }, eds);
      });
    },
    [setEdges]
  );

  const addNode = (type: string, defaultData: any = {}) => {
    const newId = `${Date.now()}`;
    const data = { ...defaultData };

    if (type === "trigger" && selectedFlow) {
      data.currentFlowId = selectedFlow.id;
    }

    let position = { x: 250, y: nodes.length * 100 + 100 };

    if (rfInstance) {
      const { x, y, zoom } = rfInstance.getViewport();
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;

      position = rfInstance.screenToFlowPosition({
        x: centerX,
        y: centerY
      });
    }

    const newNode: Node = {
      id: newId,
      type,
      data,
      position,
    };
    setNodes((nds) => [...nds, newNode]);
    setOpen(false);
  };

  const handleNodeUpdate = (id: string, newData: any) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === id) {
          return {
            ...node,
            data: {
              ...node.data,
              ...newData,
            },
          };
        }
        return node;
      })
    );

    setSelectedNode((current) => {
      if (current && current.id === id) {
        return {
          ...current,
          data: {
            ...current.data,
            ...newData,
          },
        };
      }
      return current;
    });
  };

  const onNodesDelete = useCallback(
    (deleted: any[]) => {
      let remainingNodes = [...nodes];
      setEdges(
        deleted.reduce((acc, node) => {
          const incomers = getIncomers(node, remainingNodes, acc);
          const outgoers = getOutgoers(node, remainingNodes, acc);
          const connectedEdges = getConnectedEdges([node], acc);

          const remainingEdges = acc.filter(
            (edge: Edge) => !connectedEdges.includes(edge)
          );

          const createdEdges = incomers.flatMap(({ id: source }) =>
            outgoers.map(({ id: target }) => ({
              id: `${source}->${target}`,
              source,
              target,
            }))
          );

          remainingNodes = remainingNodes.filter((rn) => rn.id !== node.id);

          return [...remainingEdges, ...createdEdges];
        }, edges)
      );
    },
    [nodes, edges, setEdges]
  );

  const handleDeleteNode = (id: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== id));
    setEdges((eds) =>
      eds.filter((edge) => edge.source !== id && edge.target !== id)
    );
    setSelectedNode(null);
  };

  const validateFlow = (nodes: Node[]) => {
    for (const node of nodes) {
      const { type, data } = node;
      switch (type) {
        case "message":
          if (!data.text?.trim()) {
            toast.error("Message Node is missing text");
            return false;
          }
          break;
        case "messageOptions":
          if (!data.text?.trim()) {
            toast.error("Message With Options Node is missing text");
            return false;
          }
          if (!data.options || data.options.length === 0) {
            toast.error("Message With Options Node must have at least one option");
            return false;
          }

          const optionTexts = new Set();
          const optionValues = new Set();
          for (const opt of data.options) {
            if (optionTexts.has(opt.text)) {
              toast.error(`Duplicate option text found: "${opt.text}"`);
              return false;
            }
            if (optionValues.has(opt.value)) {
              toast.error(`Duplicate option value found: "${opt.value}"`);
              return false;
            }
            optionTexts.add(opt.text);
            optionValues.add(opt.value);
          }
          break;
        case "image":
        case "video":
        case "audio":
        case "document":
          if (!data.media_id) {
            toast.error(`${type.charAt(0).toUpperCase() + type.slice(1)} Node is missing a file`);
            return false;
          }
          break;
        case "userInput":
          if (!data.label?.trim()) {
            toast.error("User Input Node is missing the question label");
            return false;
          }
          if (!data.fieldName?.trim()) {
            toast.error("User Input Node is missing the variable name");
            return false;
          }
          break;
        case "template":
          if (!data.templateData?.templateId) {
            toast.error("Template Node is missing a selected template");
            return false;
          }
          break;
        case "trigger":
          if (!data.flowData?.flowId) {
            toast.error("Trigger Node is missing a selected flow");
            return false;
          }
          break;
        case "decision":
          if (!data.condition?.trim()) {
            toast.error("Decision Node is missing the condition");
            return false;
          }
          break;
      }
    }
    return true;
  };

  const saveFlow = async () => {
    if (!selectedFlow) return;

    if (!validateFlow(nodes)) {
      return;
    }

    setSaving(true);
    try {
      const flowData = { nodes, edges };
      await api.patch(`/bot-flows/${selectedFlow.id}`, {
        flowJson: flowData,
        status: selectedFlow.status,
      });
      toast.success("Flow saved successfully");
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message;
      if (Array.isArray(errorMessage)) {
        errorMessage.forEach((msg: string) => toast.error(msg));
      } else {
        toast.error(errorMessage || "Error saving flow");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleFlowStatus = async (flow: Flow) => {
    setFlowStatusChange(true);
    try {
      const newStatus = !flow.status;

      await api.patch(`/bot-flows/${flow.id}`, {
        status: newStatus,
        flowJson: flow.flowJson,
      });

      setFlows((prev) =>
        prev.map((f) => (f.id === flow.id ? { ...f, status: newStatus } : f))
      );

      if (selectedFlow?.id === flow.id) {
        setSelectedFlow({ ...flow, status: newStatus });
      }
      setFlowStatusChange(false);
      toast.success(
        `Flow ${newStatus ? "Activated" : "Deactivated"} Successfully`
      );
    } catch (err: any) {
      setFlowStatusChange(false);
      const errorMessage = err?.response?.data?.message;
      if (Array.isArray(errorMessage)) {
        errorMessage.forEach((msg: string) => toast.error(msg));
      } else {
        toast.error(errorMessage || "Failed to update status");
      }
    }
  };

  const deleteFlow = async (flowId: string) => {
    try {
      await api.delete(`/bot-flows/${flowId}`);
      setFlows((prev) => prev.filter((f) => f.id !== flowId));
      setFlowToDelete(null);
      setDeletingFlow(false);
      setSelectedFlow(null);
      toast.success("Flow Deleted Successfully");
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message;
      if (Array.isArray(errorMessage)) {
        errorMessage.forEach((msg: string) => toast.error(msg));
      } else {
        toast.error(errorMessage || "Failed to delete flow");
      }
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm">
        <LoaderIcon className="animate-spin text-primary" size={40} />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-screen overflow-hidden">
        <div className="border-b border-border p-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div>
                <BackButton />
              </div>
              <Separator
                orientation="vertical"
                className="mx-2 data-[orientation=vertical]:h-4"
              />
              {selectedFlow ? (
                <>
                  <h1 className="text-lg font-semibold">
                    {selectedFlow.flowName}
                  </h1>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`text-xs px-2 py-1 rounded ${selectedFlow.status
                        ? "bg-green-500/20 text-green-400"
                        : "bg-red-500/20 text-red-400"
                        }`}
                    >
                      {selectedFlow.status ? "Active" : "Inactive"}
                    </span>
                  </div>
                </>
              ) : (
                <h1 className="text-lg font-semibold">Flow Builder</h1>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving || !selectedFlow}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Node
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Select a Node Type</DialogTitle>
                    <DialogDescription>
                      Choose a node type to add to your flow
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    {availableNodes.map((n) => (
                      <Button
                        key={n.type}
                        onClick={() => addNode(n.type, n.defaultData)}
                        variant="outline"
                        className="h-auto py-3 justify-start"
                      >
                        {n.label}
                      </Button>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
              <Button
                size="sm"
                onClick={saveFlow}
                disabled={saving || !selectedFlow}
              >
                {saving ? "Saving..." : "Save Flow"}
              </Button>
              <Button
                size="sm"
                onClick={() => setIsPreviewOpen(true)}
                disabled={saving || !selectedFlow}
              >
                Preview
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-72 border-r border-border flex flex-col">
            <div className="p-4 flex-shrink-0">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold">Flows</h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAddFlowOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add
                </Button>
              </div>

              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  type="text"
                  placeholder="Search flows..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 custom-scrollbar">
              <div className="space-y-1">
                {filteredFlows.map((flow) => (
                  <div
                    key={flow.id}
                    onClick={() => setSelectedFlow(flow)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${selectedFlow?.id === flow.id
                      ? "bg-sidebar-accent border-l-2 border-primary"
                      : "hover:bg-sidebar-accent/50"
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium truncate">
                        {flow.flowName}
                      </span>

                      {flow.status ? (
                        <div className="flex items-center space-x-2 gap-2">
                          <a
                            href="#"
                            title="Delete This Flow"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlowToDelete(flow);
                              setDeletingFlow(true);
                            }}
                          >
                            <Trash className="w-3 h-3 text-red-500 flex-shrink-0" />
                          </a>
                          <a
                            href="#"
                            title="Click To Deactivate This Flow"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlowToToggle(flow);
                              setFlowStatusChange(true);
                            }}
                          >
                            <Play className="w-3 h-3 text-green-500 flex-shrink-0" />
                          </a>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 gap-2">
                          <a
                            href="#"
                            title="Delete This Flow"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlowToDelete(flow);
                              setDeletingFlow(true);
                            }}
                          >
                            <Trash className="w-3 h-3 text-red-500 flex-shrink-0" />
                          </a>
                          <a
                            href="#"
                            title="Click To Activate This Flow"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlowToToggle(flow);
                              setFlowStatusChange(true);
                            }}
                          >
                            <Pause className="w-3 h-3 text-red-500 flex-shrink-0" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {filteredFlows.length === 0 && (
                <div className="text-muted-foreground text-sm py-4 text-center">
                  No flows found
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border">
              <div className="bg-sidebar-accent rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">
                    BOT STATUS
                  </span>
                  <Link href={`settings`}>
                    <Settings className="w-4 h-4 text-muted-foreground" />
                  </Link>
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Business ID:</span>
                    <span className="text-primary">
                      {selectedTenant?.businessId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <span
                      className={
                        bot?.status ? "text-green-400" : "text-red-400"
                      }
                    >
                      {bot?.status ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 relative">
            {selectedFlow ? (
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={(_, node) => setSelectedNode(node)}
                onNodesDelete={onNodesDelete}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onInit={setRfInstance}
                fitView
              >
                <Controls />
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={12}
                  size={1}
                />
              </ReactFlow>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="text-center">
                  <div className="w-16 h-16 bg-muted rounded-lg mb-4 mx-auto flex items-center justify-center">
                    <Settings className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Select a Flow</h3>
                  <p className="text-muted-foreground text-sm">
                    Choose a flow from the sidebar to start building
                  </p>
                </div>
              </div>
            )}
          </div>

          <FlowPreview
            open={isPreviewOpen}
            onOpenChange={setIsPreviewOpen}
            nodes={nodes}
            edges={edges}
            flowName={selectedFlow?.flowName}
            allFlows={flows}
          />
          <NodeSidebar
            node={selectedNode}
            onUpdate={handleNodeUpdate}
            onClose={() => setSelectedNode(null)}
            onDelete={handleDeleteNode}
            nodes={nodes}
          />
          <AddFlowDialog
            open={addFlowOpen}
            onOpenChange={setAddFlowOpen}
            onSubmit={handleAddFlow}
            isLoading={creatingFlow}
          />
        </div>
      </div>
      <DeleteConfirmationDialog
        open={deletingFlow}
        onOpenChange={setDeletingFlow}
        title="Delete Flow"
        description={`Are you sure you want to delete flow ${flowToDelete?.flowName} ? This action cannot be undone.`}
        onConfirm={() => {
          if (flowToDelete) deleteFlow(flowToDelete.id);
        }}
        loading={saving}
      />
      <DeleteConfirmationDialog
        open={flowStatusChange}
        onOpenChange={setFlowStatusChange}
        title={`${flowToToggle?.status ? "Deactivate" : "Activate"} Flow`}
        confirmLabel={`${flowToToggle?.status ? "Deactivate" : "Activate"}`}
        confirmVariant={`${flowToToggle?.status ? "destructive" : "success"}`}
        description={`Are you sure you want to ${flowToToggle?.status ? "deactivate" : "activate"
          } the flow "${flowToToggle?.flowName}"?`}
        onConfirm={() => {
          if (flowToToggle) toggleFlowStatus(flowToToggle);
        }}
        loading={saving}
      />
    </>
  );
};

export default BotBuilderPage;
