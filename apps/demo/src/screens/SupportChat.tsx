import {
  ChatContainer,
  ConversationHeader,
  MainContainer,
  Message,
  MessageInput,
  MessageList,
  TypingIndicator,
} from "@chatscope/chat-ui-kit-react";
import { useChat } from "../data/hooks";
import { sendChatMessage } from "../data/store";
import { PageHeader } from "../components/PageHeader";

const SUPPORT_NAME = "Jordan from Tallyhouse";

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

export function SupportChatScreen() {
  const { messages, typing } = useChat();

  return (
    <>
      <PageHeader title="Support" description="Chat with the Tallyhouse support team. We usually reply within minutes." />
      <div className="app-chat">
        <MainContainer>
          <ChatContainer>
            <ConversationHeader>
              <ConversationHeader.Content userName={SUPPORT_NAME} info="Billing support · online" />
            </ConversationHeader>
            <MessageList typingIndicator={typing ? <TypingIndicator content={`${SUPPORT_NAME} is typing`} /> : null}>
              {messages.map((message) => (
                <Message
                  key={message.id}
                  model={{
                    direction: message.author === "user" ? "outgoing" : "incoming",
                    position: "single",
                    sender: message.author === "user" ? "You" : SUPPORT_NAME,
                    sentTime: time.format(new Date(message.sentAt)),
                  }}
                >
                  <Message.TextContent text={message.text} />
                  <Message.Footer sentTime={time.format(new Date(message.sentAt))} />
                </Message>
              ))}
            </MessageList>
            <MessageInput
              placeholder="Type a message"
              attachButton={false}
              onSend={(_html, textContent) => {
                const text = textContent.trim();
                if (text) {
                  void sendChatMessage(text);
                }
              }}
            />
          </ChatContainer>
        </MainContainer>
      </div>
    </>
  );
}
