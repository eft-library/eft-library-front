"use client";

import { useTransientNotice } from "@/hooks/use-transient-notice";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import {
  createCommunityPost,
  getCommunityUpdatePost,
  updateCommunityPost,
  uploadCommunityImage,
} from "@/features/community/api";
import { CommunityTiptapEditor } from "@/features/community/components/community-tiptap-editor";
import { communityCategories } from "@/lib/constants/community-categories";
import { getPostIdFromUrlParam } from "@/features/community/utils";

interface CommunityEditorPageProps {
  postParam?: string;
}

function isEmptyHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim().length === 0 && !/<img\b/i.test(value);
}

export function CommunityEditorPage({ postParam }: CommunityEditorPageProps) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("free");
  const [contents, setContents] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { notice, showNotice, clearNotice } = useTransientNotice();
  const [draftScope, setDraftScope] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<"saved" | "restored" | "unavailable" | null>(null);
  const [updateAttempt, setUpdateAttempt] = useState(0);
  const [updateLoadState, setUpdateLoadState] = useState<"loading" | "ready" | "error">("loading");
  const publishedDraft = useRef<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const isUpdate = Boolean(postParam);
  const postId = useMemo(() => (postParam ? getPostIdFromUrlParam(postParam) : ""), [postParam]);

  const account = session?.userInfo?.email ?? session?.user?.email;
  const draftKey = !isUpdate && account ? `community:draft:v1:${account}` : null;
  const isDraftLoading = Boolean(draftKey && draftScope !== draftKey);
  const isUpdateLoading = isUpdate && updateLoadState !== "ready";
  const hasDraft = Boolean(title.trim() || !isEmptyHtml(contents) || category !== "free");

  useEffect(() => {
    if (isUpdate) return;
    let draft = { title: "", category: "free", contents: "" };
    let nextStatus: typeof draftStatus = null;
    if (draftKey) {
      try {
        publishedDraft.current = null;
        const raw = localStorage.getItem(draftKey);
        const stored: unknown = raw ? JSON.parse(raw) : null;
        if (stored && typeof stored === "object" && "title" in stored && typeof stored.title === "string"
          && "contents" in stored && typeof stored.contents === "string" && "category" in stored
          && communityCategories.some(({ id }) => id === stored.category && id !== "all" && id !== "issue")
          && typeof stored.category === "string") {
          draft = { title: stored.title, category: stored.category, contents: stored.contents };
          nextStatus = "restored";
        }
      } catch {
        nextStatus = "unavailable";
      }
    }
    setTitle(draft.title);
    setCategory(draft.category);
    setContents(draft.contents);
    setSlug("");
    setError(null);
    setDraftStatus(nextStatus);
    setDraftScope(draftKey);
    clearNotice();
  }, [clearNotice, draftKey, isUpdate]);

  useEffect(() => {
    if (!draftKey || draftScope !== draftKey || publishedDraft.current === draftKey) return;
    try {
      if (!hasDraft) {
        localStorage.removeItem(draftKey);
        setDraftStatus(null);
        return;
      }
      const next = JSON.stringify({ title, category, contents });
      if (localStorage.getItem(draftKey) === next) return;
      localStorage.setItem(draftKey, next);
      setDraftStatus("saved");
    } catch {
      setDraftStatus("unavailable");
    }
  }, [category, contents, draftKey, draftScope, hasDraft, title]);

  useEffect(() => {
    if (!isUpdate || !session?.accessToken || !postId) return;
    let ignore = false;
    setUpdateLoadState("loading");
    getCommunityUpdatePost(postId, session.accessToken)
      .then((post) => {
        if (ignore) return;
        setTitle(post.title);
        setCategory(post.category);
        setContents(post.contents);
        setSlug(post.slug);
        setUpdateLoadState("ready");
      })
      .catch(() => { if (!ignore) setUpdateLoadState("error"); });
    return () => { ignore = true; };
  }, [isUpdate, postId, session?.accessToken, updateAttempt]);

  function clearDraft() {
    if (!draftKey) return;
    try { localStorage.removeItem(draftKey); }
    catch { setDraftStatus("unavailable"); }
  }

  function discardDraft() {
    if (!window.confirm("이 브라우저에 저장된 임시 글을 삭제할까요?")) return;
    setTitle("");
    setCategory("free");
    setContents("");
    setError(null);
    setDraftStatus(null);
    clearDraft();
  }

  async function submitPost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUploading || isSaving || isDraftLoading || isUpdateLoading) return;
    if (!session?.accessToken) {
      showNotice("로그인이 필요한 기능입니다.");
      return;
    }

    const nickname = session.userInfo?.nickname ?? session.user?.name ?? "User";
    if (!title.trim() || isEmptyHtml(contents)) {
      setError("제목과 내용을 입력해 주세요.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const result = isUpdate
        ? await updateCommunityPost(
            {
              id: postId,
              slug,
              title: title.trim(),
              category,
              contents,
            },
            session.accessToken,
          )
        : await createCommunityPost(
            {
              title: title.trim(),
              category,
              contents,
              nickname,
            },
            session.accessToken,
          );
      if (!isUpdate) {
        publishedDraft.current = draftKey;
        clearDraft();
        setTitle("");
        setCategory("free");
        setContents("");
        setSlug("");
      }
      router.push(`/community/detail/${result.url}`);
    } catch {
      setError("게시글 저장에 실패했습니다.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="bg-gray-50 py-8 text-gray-950 dark:bg-[#1f232b] dark:text-gray-50">
      <form onSubmit={submitPost} className="mx-auto w-full max-w-4xl space-y-4 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="text-sm font-semibold text-orange-600 dark:text-orange-300">Community</p>
          <h1 className="mt-1 text-2xl font-black">{isUpdate ? "게시글 수정" : "글쓰기"}</h1>
        </div>

        {status !== "loading" && status !== "authenticated" ? (
          <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm font-semibold text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200">
            로그인 후 글을 작성할 수 있습니다.
          </div>
        ) : null}

        <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700/70 dark:bg-[#252932]">
          {!isDraftLoading && draftKey && draftStatus && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p role="status" className="text-gray-700 dark:text-gray-300">
                {draftStatus === "restored" ? "이 브라우저에 저장된 임시 글을 불러왔어요."
                  : draftStatus === "saved" ? "이 브라우저에 임시 저장했어요."
                  : "이 브라우저에 임시 저장할 수 없어요."}
              </p>
              {hasDraft && <button type="button" disabled={isUploading || isSaving} className="rounded px-2 py-1 font-semibold text-gray-700 underline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 dark:text-gray-300" onClick={discardDraft}>임시 글 삭제</button>}
            </div>
          )}
          {isUpdate && updateLoadState === "error" && (
            <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">
              수정할 게시글을 불러오지 못했습니다.
              <button type="button" className="ml-3 underline focus-visible:outline-2 focus-visible:outline-accent" onClick={() => setUpdateAttempt((attempt) => attempt + 1)}>다시 시도</button>
            </p>
          )}
          <select
            disabled={isSaving || isDraftLoading || isUpdateLoading}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm font-semibold outline-none dark:border-gray-700 dark:bg-[#1f232b]"
          >
            {communityCategories
              .filter((item) => item.id !== "issue" && item.id !== "all")
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.labels.ko}
                </option>
              ))}
          </select>
          <input
            disabled={isSaving || isDraftLoading || isUpdateLoading}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-11 w-full rounded-md border border-gray-200 bg-gray-50 px-3 text-sm font-semibold outline-none focus:border-orange-300 dark:border-gray-700 dark:bg-[#1f232b]"
            placeholder="제목"
          />
          {!isDraftLoading && <CommunityTiptapEditor
            key={draftKey ?? postId}
            value={contents}
            onChange={setContents}
            onUploadImage={async (file) => {
              if (!session?.accessToken) {
                showNotice("로그인이 필요한 기능입니다.");
                throw new Error("login-required");
              }
              if (file.size > 10 * 1024 * 1024) {
                showNotice("이미지는 한 장당 최대 10MB까지 올릴 수 있습니다.");
                throw new Error("image-too-large");
              }
              setError(null);
              return uploadCommunityImage(file, session.accessToken);
            }}
            disabled={status === "loading" || isSaving || isDraftLoading || isUpdateLoading}
            isUploading={isUploading}
            onUploadStateChange={setIsUploading}
          />}
          {error ? <p className="text-sm font-semibold text-red-500">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="h-10 rounded-md border border-gray-200 px-4 text-sm font-bold text-gray-700 dark:border-gray-700 dark:text-gray-200"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploading || isDraftLoading || isUpdateLoading || status === "loading"}
              className="h-10 rounded-md bg-orange-500 px-5 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isUploading ? "이미지 업로드 중" : isSaving ? "저장 중" : "저장"}
            </button>
          </div>
        </section>
      </form>
      {notice ? (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-gray-950 px-4 py-2 text-sm font-semibold text-white shadow-lg dark:bg-white dark:text-gray-950">
          {notice}
        </div>
      ) : null}
    </main>
  );
}
