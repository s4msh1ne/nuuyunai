"use client";

import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconArrowUpRight,
  IconChartLine,
  IconDroplet,
  IconInfoCircle,
  IconMapPin,
  IconMessageCircle2,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
  IconSquareFilled,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";

const maxQuestionLength = 1000;
const mascotIcon = "/nuujang-small.png";
const suggestions = [
  { text: "ผลตรวจสารหนูในน้ำผิวดิน เชียงราย", icon: IconMapPin },
  { text: "ปี 2568 เชียงใหม่ตรวจเจอสารหนูสูงสุดเท่าไร?", icon: IconChartLine },
  { text: "น้ำประปาที่ระนองเคยตรวจเจอสารหนูไหม?", icon: IconDroplet },
  { text: "ควรรับมือยังไง?", icon: IconShieldCheck },
];

type Reply =
  | { status: "pending" | "stopped" }
  | { status: "error"; text: string }
  | { status: "complete"; text: string; query?: unknown };

type Turn = { id: number; question: string; reply: Reply };

function NuuAvatar() {
  return (
    <Avatar aria-hidden="true" size="lg">
      <AvatarImage alt="" className="object-contain p-1" src={mascotIcon} />
      <AvatarFallback>
        <IconDroplet className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}

function Welcome({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <Empty className="gap-6 px-0 py-3 sm:py-6">
      <EmptyHeader className="max-w-md">
        <EmptyMedia className="mb-0 size-20 sm:size-24">
          <Image
            alt=""
            className="h-auto w-full"
            height={1316}
            src="/nuujang-smile.png"
            width={1195}
          />
        </EmptyMedia>
        <div className="flex flex-col gap-1.5">
          <EmptyTitle className="text-xl sm:text-2xl">
            อยากให้หนูจังช่วยเรื่องอะไรคะ?
          </EmptyTitle>
          <EmptyDescription>
            ค้นผลตรวจสารหนูย้อนหลังตามพื้นที่ หรือถามวิธีรับมือเมื่อสงสัยว่าน้ำปนเปื้อน
          </EmptyDescription>
        </div>
      </EmptyHeader>
      <EmptyContent className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map(({ text, icon: Icon }) => (
          <Button
            className="h-auto min-h-12 w-full justify-start gap-2.5 whitespace-normal py-2 text-left"
            key={text}
            onClick={() => onAsk(text)}
            type="button"
            variant="outline"
          >
            <Icon data-icon="inline-start" />
            <span className="flex-1">{text}</span>
            <IconArrowRight data-icon="inline-end" />
          </Button>
        ))}
      </EmptyContent>
    </Empty>
  );
}

function ReplyContent({
  reply,
  onRetry,
}: {
  reply: Reply;
  onRetry?: () => void;
}) {
  if (reply.status === "complete") {
    return (
      <Bubble className="max-w-full" variant="muted">
        <BubbleContent className="wrap-anywhere flex min-w-0 flex-col gap-2.5 px-3.5 py-3 leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:ps-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:ps-5">
          <Markdown
            components={{
              a: ({ href, children }) =>
                href ? (
                  <a href={href} rel="noreferrer" target="_blank">
                    {children}
                    <IconArrowUpRight
                      aria-hidden="true"
                      className="ms-0.5 inline size-3.5"
                    />
                  </a>
                ) : (
                  children
                ),
            }}
            skipHtml
          >
            {reply.text}
          </Markdown>
        </BubbleContent>
      </Bubble>
    );
  }

  if (reply.status === "pending") {
    return (
      <Trace>
        <TraceLine role="status" status="running">
          <TraceIcon>
            <Spinner
              aria-hidden="true"
              className="motion-reduce:animate-none"
            />
          </TraceIcon>
          <TraceTitle>กำลังเตรียมคำตอบ</TraceTitle>
        </TraceLine>
      </Trace>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Bubble
        className="max-w-full"
        variant={reply.status === "error" ? "destructive" : "muted"}
      >
        <BubbleContent>
          {reply.status === "error" ? reply.text : "หยุดค้นหาแล้ว"}
        </BubbleContent>
      </Bubble>
      {onRetry && (
        <Button onClick={onRetry} size="sm" type="button" variant="outline">
          <IconRefresh data-icon="inline-start" />
          ลองอีกครั้ง
        </Button>
      )}
    </div>
  );
}

export function NuuChat() {
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const activeRequest = useRef<{
    controller: AbortController;
    id: number;
  } | null>(null);
  const nextId = useRef(0);
  const latest = turns.at(-1);
  const pending = latest?.reply.status === "pending";

  useEffect(() => () => activeRequest.current?.controller.abort(), []);

  function stop() {
    const request = activeRequest.current;
    if (!request) return;
    activeRequest.current = null;
    request.controller.abort();
    setTurns((current) =>
      current.map((turn) =>
        turn.id === request.id
          ? { ...turn, reply: { status: "stopped" } }
          : turn,
      ),
    );
  }

  async function ask(text: string, retry?: Turn) {
    const question = text.trim();
    if (
      !question ||
      question.length > maxQuestionLength ||
      activeRequest.current
    )
      return;

    const controller = new AbortController();
    const id = retry?.id ?? nextId.current++;
    activeRequest.current = { controller, id };
    const earlierTurns = retry ? turns.filter((turn) => turn.id < id) : turns;
    const previousReply = earlierTurns.findLast(
      ({ reply }) => reply.status === "complete" && reply.query !== undefined,
    )?.reply;
    const previousQuery =
      previousReply?.status === "complete" ? previousReply.query : undefined;
    const lastReply = earlierTurns.findLast(
      ({ reply }) => reply.status === "complete",
    )?.reply;
    const lastAnswerQuery =
      lastReply?.status === "complete" ? lastReply.query : undefined;
    const history = earlierTurns
      .filter(({ reply }) => reply.status === "complete")
      .slice(-6)
      .flatMap(({ question, reply }) =>
        reply.status === "complete"
          ? [{ question, answer: reply.text.slice(0, 2000) }]
          : [],
      );
    const turn: Turn = { id, question, reply: { status: "pending" } };
    setTurns((current) =>
      retry
        ? current.map((item) => (item.id === id ? turn : item))
        : [...current, turn],
    );
    if (!retry) setDraft("");

    let reply: Reply;
    try {
      const response = await fetch("/api/arsenic/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          previousQuery,
          lastAnswerQuery,
          history,
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(135_000),
        ]),
      });
      const result: { answer_th?: unknown; query?: unknown } =
        await response.json();
      if (typeof result.answer_th !== "string" || !result.answer_th.trim()) {
        throw new Error("Missing chat answer");
      }
      reply = response.ok
        ? {
            status: "complete",
            text: result.answer_th,
            query: result.query,
          }
        : { status: "error", text: result.answer_th };
    } catch {
      reply = { status: "error", text: "ติดต่อบริการค้นผลตรวจไม่ได้ กรุณาลองอีกครั้ง" };
    }

    if (
      activeRequest.current?.controller !== controller ||
      controller.signal.aborted
    )
      return;
    activeRequest.current = null;
    setTurns((current) =>
      current.map((item) => (item.id === id ? { ...item, reply } : item)),
    );
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" />}>
        <IconMessageCircle2 data-icon="inline-start" />
        คุยกับหนูจัง AI
      </DialogTrigger>

      <DialogContent
        className="flex h-dvh max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 motion-reduce:animate-none sm:h-[min(46rem,calc(100dvh-3rem))] sm:max-w-[44rem] sm:rounded-3xl"
        initialFocus={closeButton}
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 flex-row items-center gap-3 border-b px-4 py-3.5 text-left sm:px-6">
          <NuuAvatar />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle>คุยกับหนูจัง AI</DialogTitle>
            <DialogDescription className="text-xs">
              ผลตรวจสารหนูและวิธีรับมือ
            </DialogDescription>
          </div>
          {latest && (
            <Button
              aria-label="เริ่มบทสนทนาใหม่"
              disabled={pending}
              onClick={() => {
                setTurns([]);
                setDraft("");
                closeButton.current?.focus();
              }}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconPlus />
            </Button>
          )}
          <DialogClose
            render={
              <Button
                aria-label="ปิดแชต"
                ref={closeButton}
                size="icon"
                variant="ghost"
              />
            }
          >
            <IconX />
          </DialogClose>
        </DialogHeader>

        <MessageScrollerProvider
          autoScroll
          defaultScrollPosition={latest ? "end" : "start"}
        >
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport aria-label="เลื่อนดูบทสนทนา">
              <MessageScrollerContent
                aria-label="ข้อความในแชต"
                aria-relevant="additions text"
                className="gap-5 px-4 py-5 sm:px-6"
              >
                {turns.length === 0 && (
                  <MessageScrollerItem className="my-auto" messageId="welcome">
                    <Welcome
                      onAsk={(question) => {
                        closeButton.current?.focus();
                        void ask(question);
                      }}
                    />
                  </MessageScrollerItem>
                )}
                {turns.flatMap((turn) => [
                  <MessageScrollerItem
                    key={`question-${turn.id}`}
                    messageId={`question-${turn.id}`}
                    scrollAnchor
                  >
                    <Message align="end">
                      <MessageContent>
                        <MessageHeader className="sr-only">คุณ</MessageHeader>
                        <Bubble align="end">
                          <BubbleContent className="wrap-anywhere whitespace-pre-wrap">
                            {turn.question}
                          </BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>,
                  <MessageScrollerItem
                    key={`reply-${turn.id}`}
                    messageId={`reply-${turn.id}`}
                  >
                    <Message className="items-start">
                      <MessageAvatar className="hidden self-start sm:block">
                        <NuuAvatar />
                      </MessageAvatar>
                      <MessageContent className="gap-1.5">
                        <MessageHeader>หนูจัง</MessageHeader>
                        <ReplyContent
                          onRetry={
                            turn.id === latest?.id
                              ? () => {
                                  closeButton.current?.focus();
                                  void ask(turn.question, turn);
                                }
                              : undefined
                          }
                          reply={turn.reply}
                        />
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>,
                ])}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton aria-label="เลื่อนไปท้ายบทสนทนา">
              <IconArrowDown />
            </MessageScrollerButton>
          </MessageScroller>
        </MessageScrollerProvider>

        <DialogFooter className="shrink-0 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:block sm:px-6">
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <Field>
              <InputGroup>
                <InputGroupTextarea
                  aria-label="คำถามถึงหนูจัง"
                  className="max-h-28 min-h-12 px-3 py-3"
                  maxLength={maxQuestionLength}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key !== "Enter" ||
                      event.shiftKey ||
                      event.nativeEvent.isComposing ||
                      event.keyCode === 229
                    )
                      return;
                    event.preventDefault();
                    if (!pending) event.currentTarget.form?.requestSubmit();
                  }}
                  placeholder="ถามเรื่องผลตรวจหรือวิธีรับมือ…"
                  ref={input}
                  rows={1}
                  value={draft}
                />
                <InputGroupAddon
                  align="inline-end"
                  className="self-end px-2.5 py-2"
                >
                  {pending ? (
                    <InputGroupButton
                      aria-label="หยุดค้นหา"
                      onClick={() => {
                        stop();
                        input.current?.focus();
                      }}
                      size="icon-sm"
                      type="button"
                      variant="secondary"
                    >
                      <IconSquareFilled />
                    </InputGroupButton>
                  ) : (
                    <InputGroupButton
                      aria-label="ส่งคำถาม"
                      disabled={!draft.trim()}
                      size="icon-sm"
                      type="submit"
                      variant="default"
                    >
                      <IconArrowUp />
                    </InputGroupButton>
                  )}
                </InputGroupAddon>
              </InputGroup>
            </Field>
            <p className="flex items-start gap-1.5 text-muted-foreground text-xs leading-relaxed">
              <IconInfoCircle
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
              />
              ผลตรวจย้อนหลังใช้รับรองความปลอดภัยของน้ำในปัจจุบันไม่ได้
            </p>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
