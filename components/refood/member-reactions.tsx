import { Badge } from "@/components/ui/badge";
import type { FamilyMember, Reaction, Reactions } from "@/lib/refood/state";

const SHOWN: { reaction: Exclude<Reaction, "none">; label: string; variant: "secondary" | "destructive" }[] = [
  { reaction: "liked", label: "잘 먹음", variant: "secondary" },
  { reaction: "disliked", label: "싫어함", variant: "destructive" },
];

/**
 * Who liked and who disliked a meal, under each member's current name.
 * `members` includes removed ones so their past reactions still show.
 */
export function MemberReactions({
  members,
  reactions,
}: {
  members: FamilyMember[];
  reactions: Reactions;
}) {
  const rows = SHOWN.map((row) => ({
    ...row,
    names: members
      .filter((member) => reactions[member.id] === row.reaction)
      .map((member) => member.name),
  })).filter((row) => row.names.length > 0);

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      {rows.length === 0 ? (
        <p className="text-muted-foreground">식구 반응은 표시하지 않았어요.</p>
      ) : (
        rows.map((row) => (
          <p key={row.reaction} className="flex items-center gap-2">
            <Badge variant={row.variant}>{row.label}</Badge>
            {row.names.join(", ")}
          </p>
        ))
      )}
    </div>
  );
}
