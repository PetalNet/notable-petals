<script lang="ts">
	import type { FederationPeer } from '$lib/types';

	let peers: FederationPeer[] = $state([]);
	let newPeerUrl = $state('');

	async function addPeer() {
		if (!newPeerUrl.trim()) return;
		// TODO: Call federation.remote.ts addPeer
		newPeerUrl = '';
	}
</script>

<svelte:head>
	<title>Federation - Notable Petals</title>
</svelte:head>

<div class="p-6">
	<h1 class="text-2xl font-bold text-gray-900">Federation Peers</h1>
	<p class="mt-1 text-sm text-gray-500">Connect with other Notable Petals instances to share notes.</p>

	<div class="mt-6">
		<form onsubmit={addPeer} class="flex gap-3">
			<input
				type="url"
				bind:value={newPeerUrl}
				placeholder="https://peer.example.com"
				class="flex-1 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
			/>
			<button
				type="submit"
				class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
			>
				Add Peer
			</button>
		</form>
	</div>

	<div class="mt-8">
		{#if peers.length === 0}
			<p class="text-sm text-gray-500">No federation peers configured.</p>
		{:else}
			<ul class="divide-y divide-gray-200">
				{#each peers as peer (peer.id)}
					<li class="flex items-center justify-between py-4">
						<div>
							<p class="font-medium text-gray-900">{peer.name}</p>
							<p class="text-sm text-gray-500">{peer.baseUrl}</p>
						</div>
						<span
							class="inline-flex rounded-full px-2 py-1 text-xs font-medium"
							class:bg-green-100={peer.status === 'active'}
							class:text-green-800={peer.status === 'active'}
							class:bg-yellow-100={peer.status === 'pending'}
							class:text-yellow-800={peer.status === 'pending'}
							class:bg-red-100={peer.status === 'rejected' || peer.status === 'inactive'}
							class:text-red-800={peer.status === 'rejected' || peer.status === 'inactive'}
						>
							{peer.status}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
