<script lang="ts">
	import { getContext, type Component, type Snippet } from "svelte";
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../lib/utils.js";
	import { creerIsMobile } from "../../../lib/hooks/is-mobile.svelte.js";
	import { FIELD_SIZE, FIELD_SIZE_TOUCH } from "../../../lib/field.js";
	import { CLE_CHAMP, type ContexteChamp } from "../../patterns/FormField.svelte";

	type InputType = Exclude<HTMLInputTypeAttribute, "file">;

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, "type"> &
			({ type: "file"; files?: FileList } | { type?: InputType; files?: undefined })
	> & {
		icon?: Snippet | Component<any>;
		/** La taille au doigt même à la souris (`FIELD_SIZE_TOUCH`) : une page de connexion. */
		touch?: boolean;
	};

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		class: className,
		"data-slot": dataSlot = "input",
		icon: Icon,
		touch = false,
		placeholder,
		...restProps
	}: Props = $props();

	/*
	  Sur téléphone, l'intitulé descend dans le champ — la disposition iOS, qui rend
	  une ligne par champ. Le bloc ne masque le sien qu'une fois qu'on l'a pris.

	  Il l'emporte sur un texte d'invite déjà fourni : ces invites sont des exemples
	  (« Ex : Maillot du club… »), utiles à la souris où le libellé est visible
	  au-dessus, mais qui laisseraient un champ sans nom une fois celui-ci masqué.
	*/
	/*
	  Seul un champ de texte montre son invite. Une date ou une heure n'en affiche jamais (Safari
	  comme Chrome y dessinent leur propre gabarit), et un nombre arrive presque toujours
	  pré-rempli : l'intitulé absorbé disparaissait alors, et le formulaire d'une soirée d'indiv
	  n'alignait plus au téléphone que « 19:30 », « 2 », « 30 », « 2 », sans dire quoi est quoi.
	  Ces champs gardent leur libellé au-dessus.
	*/
	const TYPES_TEXTE = new Set([undefined, "text", "email", "tel", "url", "search", "password"]);

	const champ = getContext<ContexteChamp | undefined>(CLE_CHAMP);
	const requete = creerIsMobile();
	const absorbable = $derived(!!champ && champ.absorbable && requete.current && TYPES_TEXTE.has(type));
	const invite = $derived(absorbable ? champ!.label : placeholder);

	$effect(() => {
		if (absorbable) champ!.absorberLabel();
	});
</script>

<div class="relative w-full flex items-center">
	{#if Icon}
		<div class="absolute left-2.5 text-muted-foreground pointer-events-none flex items-center justify-center">
			<Icon class="w-4 h-4" />
		</div>
	{/if}
	{#if type === "file"}
		<input
			bind:this={ref}
			data-slot={dataSlot}
			class={cn(
				"dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-3 aria-invalid:ring-3 file:text-foreground placeholder:text-muted-foreground w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
				touch ? FIELD_SIZE_TOUCH : FIELD_SIZE,
				Icon && "!pl-9",
				className
			)}
			type="file"
			placeholder={invite}
			bind:files
			bind:value
			{...restProps}
		/>
	{:else}
		<input
			bind:this={ref}
			data-slot={dataSlot}
			class={cn(
				"dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-3 aria-invalid:ring-3 file:text-foreground placeholder:text-muted-foreground w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
				touch ? FIELD_SIZE_TOUCH : FIELD_SIZE,
				Icon && "!pl-9",
				className
			)}
			{type}
			placeholder={invite}
			bind:value
			{...restProps}
		/>
	{/if}
</div>

<style>
	/*
	  Les flèches d'un champ numérique ne servent à rien : trop petites pour être
	  visées au doigt, elles ne font gagner un pas que sur des valeurs minuscules et
	  volent de la largeur à la saisie. On tape le nombre.
	*/
	input[type="number"] {
		appearance: textfield;
		-moz-appearance: textfield;
	}

	input[type="number"]::-webkit-outer-spin-button,
	input[type="number"]::-webkit-inner-spin-button {
		-webkit-appearance: none;
		appearance: none;
		margin: 0;
	}
</style>
