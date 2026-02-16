import { Node } from "reactflow";
import { nodeEditors } from "./NodeEditor/NodeEditors";
import { Button } from "../ui/button";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { useState } from "react";

interface NodeSidebarProps {
  node: Node | null;
  onUpdate: (id: string, data: any) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
  nodes?: Node[];
}

export default function NodeSidebar({
  node,
  onUpdate,
  onClose,
  onDelete,
  nodes = [],
}: NodeSidebarProps) {
  const [deleteNodeModal, setDeleteNodeModal] = useState(false);

  if (!node) return null;

  const Editor = nodeEditors[node.type as keyof typeof nodeEditors];
  if (!Editor) return null;

  const otherNodes = nodes.filter((n) => n.id !== node.id);

  const handleChange = (field: string, value: any) => {
    const currentData = node.data || {};
    onUpdate(node.id, { ...currentData, [field]: value });
  };

  return (
    <>
      <div className="w-80 border-l p-4 bg-card overflow-y-auto flex flex-col justify-between">
        <div>
          <h2 className="font-semibold text-lg mb-3">Edit {node.type} Node</h2>
          <Editor
            data={node.data}
            onChange={handleChange}
            onDelete={onDelete}
            otherNodes={otherNodes}
          />
        </div>

        <div className="mt-4 flex flex-col space-y-2">
          <Button
            variant="destructive"
            className="w-full"
            onClick={() => setDeleteNodeModal(true)}
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Node
          </Button>

          <Button className="w-full" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      <Dialog open={deleteNodeModal} onOpenChange={setDeleteNodeModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Node</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this <strong>{node.type}</strong>{" "}
              node? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setDeleteNodeModal(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onDelete(node.id);
                setDeleteNodeModal(false);
              }}
            >
              Delete Node
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
