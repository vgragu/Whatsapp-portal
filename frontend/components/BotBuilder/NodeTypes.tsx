import CarouselNode from "./Nodes/CarouselNode"
import MessageNode from "./Nodes/MessageNode"
import TriggerNode from "./Nodes/TriggerNode"
import MessageWithOptionsNode from "./Nodes/MessageWithOptionsNode"
import MediaNode from "./Nodes/MediaNode"
import UserInputNode from "./Nodes/UserInputNode"
import DecisionNode from "./Nodes/DecisionNode"
import TemplateNode from "./Nodes/TemplateNode"

export const nodeTypes = {
  message: MessageNode,
  messageOptions: MessageWithOptionsNode,
  decision: DecisionNode,
  carousel: CarouselNode,
  image: (props: any) => <MediaNode {...props} data={{ ...props.data, type: "image" }} />,
  document: (props: any) => <MediaNode {...props} data={{ ...props.data, type: "document" }} />,
  audio: (props: any) => <MediaNode {...props} data={{ ...props.data, type: "audio" }} />,
  video: (props: any) => <MediaNode {...props} data={{ ...props.data, type: "video" }} />,
  trigger: TriggerNode,
  template: TemplateNode,
  userInput: UserInputNode,
};
