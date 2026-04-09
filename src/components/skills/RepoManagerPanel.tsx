import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, ExternalLink, Plus, Key, Eye, EyeOff } from "lucide-react";
import { settingsApi } from "@/lib/api";
import { skillsApi } from "@/lib/api/skills";
import { FullScreenPanel } from "@/components/common/FullScreenPanel";
import type { DiscoverableSkill, SkillRepo } from "@/lib/api/skills";

interface RepoManagerPanelProps {
  repos: SkillRepo[];
  skills: DiscoverableSkill[];
  onAdd: (repo: SkillRepo) => Promise<void>;
  onRemove: (owner: string, name: string) => Promise<void>;
  onClose: () => void;
}

export function RepoManagerPanel({
  repos,
  skills,
  onAdd,
  onRemove,
  onClose,
}: RepoManagerPanelProps) {
  const { t } = useTranslation();
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [source, setSource] = useState<"github" | "gitlab">("github");
  const [host, setHost] = useState("");
  const [error, setError] = useState("");
  const [gitlabToken, setGitlabToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(false);

  const getSkillCount = (repo: SkillRepo) =>
    skills.filter(
      (skill) =>
        skill.repoOwner === repo.owner &&
        skill.repoName === repo.name &&
        (skill.repoBranch || "main") === (repo.branch || "main"),
    ).length;

  const parseRepoUrl = (
    url: string,
    sourceType: "github" | "gitlab",
    customHost?: string,
  ): { owner: string; name: string; host?: string } | null => {
    let cleaned = url.trim();
    cleaned = cleaned.replace(/\.git$/, "");

    const defaultHost = sourceType === "github" ? "github.com" : "gitlab.com";
    const effectiveHost = customHost || defaultHost;

    const hostPattern = sourceType === "github"
      ? /^https?:\/\/github\.com\//
      : /^https?:\/\/[^/]+\//;

    cleaned = cleaned.replace(hostPattern, "");

    const parts = cleaned.split("/");
    if (parts.length === 2 && parts[0] && parts[1]) {
      return {
        owner: parts[0],
        name: parts[1],
        host: effectiveHost !== defaultHost ? effectiveHost : undefined,
      };
    }

    // 简化格式: owner/name
    const simpleParts = cleaned.split("/");
    if (simpleParts.length === 2 && simpleParts[0] && simpleParts[1]) {
      return {
        owner: simpleParts[0],
        name: simpleParts[1],
        host: effectiveHost !== defaultHost ? effectiveHost : undefined,
      };
    }

    return null;
  };

  const handleAdd = async () => {
    setError("");

    const parsed = parseRepoUrl(repoUrl, source, host);
    if (!parsed) {
      setError(t("skills.repo.invalidUrl"));
      return;
    }

    try {
      await onAdd({
        source,
        host: parsed.host,
        owner: parsed.owner,
        name: parsed.name,
        branch: branch || "main",
        enabled: true,
      });

      setRepoUrl("");
      setBranch("");
      setHost("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("skills.repo.addFailed"));
    }
  };

  const handleOpenRepo = async (repo: SkillRepo) => {
    let baseUrl: string;
    if (repo.source === "github") {
      baseUrl = "https://github.com";
    } else {
      const host = repo.host || "gitlab.com";
      // 如果 host 包含协议前缀，直接使用；否则加上 https://
      baseUrl = host.startsWith("http://") || host.startsWith("https://")
        ? host
        : `https://${host}`;
    }
    try {
      await settingsApi.openExternal(`${baseUrl}/${repo.owner}/${repo.name}`);
    } catch (error) {
      console.error("Failed to open URL:", error);
    }
  };

  const handleSaveToken = async () => {
    try {
      await skillsApi.setGitlabToken(gitlabToken);
      setTokenSaved(true);
      setTimeout(() => setTokenSaved(false), 2000);
    } catch (e) {
      console.error("Failed to save GitLab token:", e);
    }
  };

  return (
    <FullScreenPanel
      isOpen={true}
      title={t("skills.repo.title")}
      onClose={onClose}
    >
      {/* 添加仓库表单 */}
      <div className="space-y-4 glass-card rounded-xl p-6">
        <h3 className="text-base font-semibold text-foreground">
          {t("skills.addRepo")}
        </h3>
        <div className="space-y-4">
          {/* 来源选择 */}
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="source"
                value="github"
                checked={source === "github"}
                onChange={() => setSource("github")}
                className="accent-blue-600"
              />
              <span className="text-sm text-foreground">GitHub</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="source"
                value="gitlab"
                checked={source === "gitlab"}
                onChange={() => setSource("gitlab")}
                className="accent-orange-600"
              />
              <span className="text-sm text-foreground">GitLab</span>
            </label>
          </div>

          {/* 自托管 GitLab 地址 */}
          {source === "gitlab" && (
            <div>
              <Label htmlFor="host" className="text-foreground">
                {t("skills.repo.host") || "Host"}
              </Label>
              <Input
                id="host"
                placeholder="gitlab.example.com"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="mt-2"
              />
            </div>
          )}

          {/* GitLab Token (仅 GitLab 显示) */}
          {source === "gitlab" && (
            <div>
              <Label htmlFor="gitlab-token" className="text-foreground">
                {t("skills.repo.gitlabToken") || "GitLab Token"}
              </Label>
              <div className="relative mt-2">
                <div className="absolute left-3 top-1/2 -translate-y-1/2">
                  <Key className="h-4 w-4 text-muted-foreground" />
                </div>
                <Input
                  id="gitlab-token"
                  type={showToken ? "text" : "password"}
                  placeholder={t("skills.repo.gitlabTokenPlaceholder") || "GitLab Personal Access Token"}
                  value={gitlabToken}
                  onChange={(e) => setGitlabToken(e.target.value)}
                  className="pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button
                onClick={handleSaveToken}
                variant="outline"
                size="sm"
                type="button"
                disabled={!gitlabToken.trim()}
                className="mt-2"
              >
                {tokenSaved ? "✓ " : ""}{t("common.save") || "保存"}
              </Button>
            </div>
          )}

          <div>
            <Label htmlFor="repo-url" className="text-foreground">
              {t("skills.repo.url")}
            </Label>
            <Input
              id="repo-url"
              placeholder={
                source === "github"
                  ? t("skills.repo.urlPlaceholder") || "owner/repo-name"
                  : "owner/repo-name"
              }
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="branch" className="text-foreground">
              {t("skills.repo.branch")}
            </Label>
            <Input
              id="branch"
              placeholder={t("skills.repo.branchPlaceholder")}
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="mt-2"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <Button
            onClick={handleAdd}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            type="button"
          >
            <Plus className="h-4 w-4 mr-2" />
            {t("skills.repo.add")}
          </Button>
        </div>
      </div>

      {/* 仓库列表 */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">
          {t("skills.repo.list")}
        </h3>
        {repos.length === 0 ? (
          <div className="text-center py-12 glass-card rounded-xl">
            <p className="text-sm text-muted-foreground">
              {t("skills.repo.empty")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {repos.map((repo) => (
              <div
                key={`${repo.source}:${repo.host || ""}/${repo.owner}/${repo.name}`}
                className="flex items-center justify-between glass-card rounded-xl px-4 py-3"
              >
                <div>
                  <div className="text-sm font-medium text-foreground flex items-center gap-2">
                    {repo.owner}/{repo.name}
                    <span className="inline-flex items-center rounded-full border border-border-default px-2 py-0.5 text-[10px]">
                      {repo.source === "github" ? "GitHub" : "GitLab"}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {t("skills.repo.branch")}: {repo.branch || "main"}
                    {repo.host && ` (${repo.host})`}
                    <span className="ml-3 inline-flex items-center rounded-full border border-border-default px-2 py-0.5 text-[11px]">
                      {t("skills.repo.skillCount", {
                        count: getSkillCount(repo),
                      })}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    onClick={() => handleOpenRepo(repo)}
                    title={t("common.view", { defaultValue: "查看" })}
                    className="hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    onClick={() => onRemove(repo.owner, repo.name)}
                    title={t("common.delete")}
                    className="hover:text-red-500 hover:bg-red-100 dark:hover:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </FullScreenPanel>
  );
}
