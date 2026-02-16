"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import dynamic from "next/dynamic";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
});

interface BodyEditorProps {
  content: string;
  updateContent: (patch: { body: string }) => void;
  addVariableToBody: () => void;
  error?: string;
  onEditorReady?: (editor: any) => void;
}

const MAX_LENGTH = 1024;

/** WhatsApp rule: {{n}} = 4 characters */
const calculateLength = (text: string) => {
  const vars = text.match(/\{\{\d+\}\}/g) || [];
  const withoutVars = text.replace(/\{\{\d+\}\}/g, "");
  return withoutVars.length + vars.length * 4;
};

export default function BodyEditor({
  content,
  updateContent,
  addVariableToBody,
  error,
  onEditorReady,
}: BodyEditorProps) {
  const [showEmoji, setShowEmoji] = useState(false);
  const [charCount, setCharCount] = useState(0);

  const editor = useEditor({
    extensions: [StarterKit],
    content: content || "",
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      const text = editor.getText();
      const length = calculateLength(text);

      if (length <= MAX_LENGTH) {
        setCharCount(length);
        updateContent({ body: editor.getHTML() });
      } else {
        editor.commands.undo(); // hard stop
      }
    },
  });

  /** expose editor to parent */
  useEffect(() => {
    if (editor && onEditorReady) onEditorReady(editor);
  }, [editor, onEditorReady]);

  /** sync external content */
  useEffect(() => {
    if (!editor) return;
    if (content !== editor.getHTML()) {
      editor.commands.setContent(content || "");
      setCharCount(calculateLength(editor.getText()));
    }
  }, [content, editor]);

  if (!editor) return <div>Loading editor…</div>;

  const remaining = MAX_LENGTH - charCount;
  const warn = remaining <= 100;

  return (
    <div className="border rounded p-4 relative">
      {/* Header */}
      <div className="flex justify-between items-center mb-2">
        <h4 className="font-semibold">Body</h4>
        <span
          className={`text-sm font-medium ${
            warn ? "text-red-600" : "text-gray-500"
          }`}
        >
          Used {charCount} | Remaining {remaining}
        </span>
      </div>

      {/* Editor */}
      <div className="border rounded min-h-[200px] max-h-[260px] overflow-y-auto p-2 break-words">
        <EditorContent editor={editor} />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`px-2 py-1 rounded ${
            editor.isActive("bold")
              ? "bg-white font-bold text-black border"
              : "bg-[#3677E1] text-white"
          }`}
        >
          B
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`px-2 py-1 rounded ${
            editor.isActive("italic")
              ? "bg-white font-bold text-black border"
              : "bg-[#3677E1] text-white"
          }`}
        >
          I
        </button>

        <button
          type="button"
          onClick={() => setShowEmoji((p) => !p)}
          className="px-2 py-1 rounded bg-[#3677E1] text-white"
        >
          😊
        </button>

        <button
          type="button"
          onClick={addVariableToBody}
          disabled={remaining < 4}
          className="px-2 py-1 bg-[#3677E1] text-white rounded disabled:opacity-50"
        >
          + Add Variable
        </button>
      </div>

      {/* Emoji Picker */}
      {showEmoji && (
        <div className="absolute left-0 bottom-[60px] z-50">
          <div className="rounded-xl shadow-lg bg-white border overflow-hidden animate-slide-up">
            <EmojiPicker
              height={350}
              width={300}
              lazyLoadEmojis
              onEmojiClick={(emojiData) => {
                if (remaining > 0) {
                  editor.chain().focus().insertContent(emojiData.emoji).run();
                }
                setShowEmoji(false);
              }}
            />
          </div>
        </div>
      )}

      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}

      {/* Editor visibility FIX */}
      <style jsx global>{`
        .ProseMirror {
          min-height: 150px;
          outline: none;
          white-space: pre-wrap;
          word-break: break-word;
        }
        .animate-slide-up {
          animation: slideUp 0.18s ease-out;
        }
        @keyframes slideUp {
          from {
            transform: translateY(10px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
