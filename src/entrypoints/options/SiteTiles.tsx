import { Checkbox, cn } from "obp-ui";
import { useId } from "react";
import { SiteLogo } from "../../components/SiteLogo";
import type { Site } from "../../lib/sites";

type Props = {
    sites: Site[];
    picked: string[];
    onPick: (host: string, on: boolean) => void;
    className?: string;
};

export function SiteTiles({ sites, picked, onPick, className }: Props) {
    const id = useId();
    return (
        <div className={cn("grid grid-cols-2 gap-2", className)}>
            {sites.map(({ host, name }) => (
                <label
                    key={host}
                    htmlFor={`${id}${host}`}
                    className="group/checkbox-field flex h-12 cursor-pointer items-center gap-2.5 rounded-lg border bg-card pr-3.5 pl-3 font-medium select-none hover:bg-secondary has-data-checked:border-primary has-data-checked:bg-accent has-data-checked:text-accent-foreground"
                >
                    <SiteLogo host={host} />
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <Checkbox
                        id={`${id}${host}`}
                        aria-label={name}
                        checked={picked.includes(host)}
                        onCheckedChange={(on) => onPick(host, on === true)}
                    />
                </label>
            ))}
        </div>
    );
}
