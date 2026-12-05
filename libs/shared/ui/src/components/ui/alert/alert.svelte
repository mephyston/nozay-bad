<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";

	/*
	  Le ton se lit à l'icône et au liseré, dans la couleur de référence pure ; le texte,
	  lui, mêle cette couleur à celle du texte courant. En couleur pure sur sa propre
	  teinte, l'ambre tombait à 1,9:1 et le vert à 2,2:1 — illisibles au soleil, au bord
	  d'un terrain. À 45 %, les quatre tons passent 4,5:1 (WCAG AA), en clair comme en sombre.
	  `destructive` n'avait pas de fond : il prend la teinte des trois autres.
	*/
	export const alertVariants = tv({
		base: "grid gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4 group/alert relative w-full",
		variants: {
			variant: {
				default: "bg-card text-card-foreground",
				destructive: "bg-destructive/10 border-destructive/30 text-[color-mix(in_srgb,var(--color-destructive)_45%,var(--color-foreground))] *:[svg]:text-destructive *:data-[slot=alert-description]:text-current",
				success: "bg-success/10 border-success/30 text-[color-mix(in_srgb,var(--color-success)_45%,var(--color-foreground))] *:[svg]:text-success *:data-[slot=alert-description]:text-current",
				warning: "bg-warning/10 border-warning/30 text-[color-mix(in_srgb,var(--color-warning)_45%,var(--color-foreground))] *:[svg]:text-warning *:data-[slot=alert-description]:text-current",
				info: "bg-info/10 border-info/30 text-[color-mix(in_srgb,var(--color-info)_45%,var(--color-foreground))] *:[svg]:text-info *:data-[slot=alert-description]:text-current",
				ai: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 *:data-[slot=alert-description]:text-purple-600/90 dark:*:data-[slot=alert-description]:text-purple-400/90 *:[svg]:text-current",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	});

	export type AlertVariant = VariantProps<typeof alertVariants>["variant"];
</script>

<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		variant = "default",
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		variant?: AlertVariant;
	} = $props();
</script>

<div
	bind:this={ref}
	data-slot="alert"
	role="alert"
	class={cn(alertVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</div>
