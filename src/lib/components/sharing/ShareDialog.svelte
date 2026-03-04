<script lang="ts">
	import { shareNote, revokeShare, getSharesForNote } from '$lib/shares.remote';

	interface Props {
		noteId: string;
		open: boolean;
	}

	let { noteId, open = $bindable() }: Props = $props();

	let shares: Awaited<ReturnType<typeof getSharesForNote>> = $state([]);
	let loading = $state(false);
	let error = $state('');

	let email = $state('');
	let permission: 'view' | 'edit' = $state('view');
	let submitting = $state(false);
	let revoking: string | null = $state(null);

	async function loadShares() {
		loading = true;
		error = '';
		try {
			shares = await getSharesForNote(noteId);
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : 'Failed to load shares';
			error = message;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (open) {
			loadShares();
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!email.trim()) return;

		submitting = true;
		error = '';
		try {
			await shareNote({ noteId, email: email.trim(), permission });
			email = '';
			permission = 'view';
			await loadShares();
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : 'Failed to share note';
			error = message;
		} finally {
			submitting = false;
		}
	}

	async function handleRevoke(shareId: string) {
		revoking = shareId;
		error = '';
		try {
			await revokeShare(shareId);
			await loadShares();
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : 'Failed to revoke share';
			error = message;
		} finally {
			revoking = null;
		}
	}

	function handleBackdropClick() {
		open = false;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			open = false;
		}
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
		onclick={handleBackdropClick}
		onkeydown={handleKeydown}
	>
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div
			class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
			role="dialog"
			aria-modal="true"
			aria-label="Share note"
			tabindex="-1"
			onclick={(e) => e.stopPropagation()}
		>
			<div class="mb-4 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-gray-900">Share this note</h2>
				<button
					type="button"
					class="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
					onclick={() => (open = false)}
					aria-label="Close"
				>
					<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
						<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form onsubmit={handleSubmit} class="mb-6">
				<div class="flex gap-2">
					<input
						type="email"
						bind:value={email}
						placeholder="Email address"
						required
						class="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					/>
					<select
						bind:value={permission}
						class="rounded-md border border-gray-300 px-2 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					>
						<option value="view">View</option>
						<option value="edit">Edit</option>
					</select>
					<button
						type="submit"
						disabled={submitting || !email.trim()}
						class="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
					>
						{#if submitting}
							Sharing...
						{:else}
							Share
						{/if}
					</button>
				</div>
			</form>

			{#if error}
				<div class="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
					{error}
				</div>
			{/if}

			<div>
				<h3 class="mb-2 text-sm font-medium text-gray-700">People with access</h3>

				{#if loading}
					<div class="flex items-center justify-center py-6">
						<div class="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600"></div>
						<span class="ml-2 text-sm text-gray-500">Loading...</span>
					</div>
				{:else if shares.length === 0}
					<p class="py-4 text-center text-sm text-gray-500">
						This note hasn't been shared with anyone yet.
					</p>
				{:else}
					<ul class="divide-y divide-gray-100">
						{#each shares as share (share.id)}
							<li class="flex items-center justify-between py-3">
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium text-gray-900">
										{share.sharedWithName ?? 'Unknown user'}
									</p>
									<p class="truncate text-xs text-gray-500">
										{share.sharedWithEmail}
									</p>
								</div>
								<div class="ml-3 flex items-center gap-2">
									<span
										class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium {share.permission === 'edit'
											? 'bg-green-100 text-green-700'
											: 'bg-gray-100 text-gray-600'}"
									>
										{share.permission === 'edit' ? 'Edit' : 'View'}
									</span>
									<button
										type="button"
										disabled={revoking === share.id}
										onclick={() => handleRevoke(share.id)}
										class="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
									>
										{#if revoking === share.id}
											Revoking...
										{:else}
											Revoke
										{/if}
									</button>
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	</div>
{/if}
