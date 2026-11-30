import { useI18n } from "../../../i18n/store";
import { isTauri, revealPath } from "../../../lib/ipc";
import { FileIcon, FolderIcon } from "../../icons";
import { PopMenu, toast } from "../../primitives";

/* ==========================================================================
   路径右键菜单（spec §7.4）—— 统一走 PopMenu，命名空间与结束进程菜单隔离
   （与 CleanDrawer 同域；独立文件避免 GroupPick ↔ CleanDrawer 循环依赖）
   ========================================================================== */

export function PathMenu({
  x,
  y,
  path,
  isDir,
  onClose,
}: {
  x: number;
  y: number;
  path: string;
  isDir: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();

  const reveal = async () => {
    if (!isTauri()) {
      toast(t("disk.err.needsDesktop"), "error");
      return;
    }
    try {
      await revealPath(path);
      toast(t("disk.pathMenu.revealOk"), "ok");
    } catch (e) {
      toast(String(e), "error");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(path);
      toast(t("disk.pathMenu.copyOk"), "ok");
    } catch {
      toast(t("disk.pathMenu.copyFail"), "error");
    }
  };

  return (
    <PopMenu
      x={x}
      y={y}
      onClose={onClose}
      items={[
        {
          label: isDir ? t("disk.pathMenu.openDir") : t("disk.pathMenu.revealFile"),
          icon: isDir ? <FolderIcon size={12} /> : <FileIcon size={12} />,
          onSelect: () => void reveal(),
        },
        { label: t("disk.pathMenu.copyPath"), icon: <span className="font-mono text-[10px]">⧉</span>, onSelect: () => void copy() },
      ]}
    />
  );
}