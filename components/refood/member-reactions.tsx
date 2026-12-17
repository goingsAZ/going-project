import { Badge } from "@/components/ui/badge";
import { MEMBERS, type Reaction, type Reactions } from "@/lib/refood/state";

const SHOWN: { reaction: Exclude<Reaction, "none">; label: string; variant: "secondary" | "destructive" }[] = [
  { reaction: "liked", label: "잘 먹음", variant: "secondary" },
  { reaction: "disliked", label: "싫어함", variant: "destructive" },
];

/** Who liked and who disliked a meal; members left unmarked are omitted. */
export function MemberReactions({
  reactions,
  label,
}: {
  reactions: Reactions;
  label?: string;
}) {
  const rows = SHOWN.map((row) => ({
    ...row,
    members: MEMBERS.filter((member) => reactions[member] === row.reaction),
  })).filter((row) => row.members.length > 0);

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5 text-sm">
      {rows.length === 0 ? (
        <p className="text-muted-foreground">식구 반응은 표시하지 않았어요.</p>
      ) : (
        rows.map((row) => (
          <p key={row.reaction} className="flex items-center gap-2">
            <Badge variant={row.variant}>{row.label}</Badge>
            {row.members.join(", ")}
          </p>
        ))
      )}
    </div>
  );
}
