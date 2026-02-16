import CarouselNodeEditor from "./CarouselNodeEditor";
import MessageNodeEditor from "./MessageNodeEditor";
import OptionsNodeEditor from "./MessageWithOptionsNodeEditor";
import TriggerNodeEditor from "./TriggerNodeEditor";
import MediaNodeEditor from "./MediaNodeEditor";
import DecisionNodeEditor from "./DecisionNodeEditor";
import UserInputNodeEditor from "./UserInputNodeEditor";
import TemplateNodeEditor from "./TemplateNodeEditor";

export const nodeEditors: Record<string, any> = {
  message: MessageNodeEditor,
  messageOptions: OptionsNodeEditor,
  decision: DecisionNodeEditor,
  carousel: CarouselNodeEditor,
  image: (props: any) => <MediaNodeEditor {...props} label="Image" />,
  document: (props: any) => <MediaNodeEditor {...props} label="Document" />,
  audio: (props: any) => <MediaNodeEditor {...props} label="Audio" />,
  video: (props: any) => <MediaNodeEditor {...props} label="Video" />,
  trigger: TriggerNodeEditor,
  template: TemplateNodeEditor,
  userInput: UserInputNodeEditor,
};
