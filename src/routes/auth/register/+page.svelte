<script lang="ts">
	import { enhance } from '$app/forms';

	let loading = $state(false);
	let error = $state('');
</script>

<svelte:head>
	<title>Register - Notable Petals</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-gray-50">
	<div class="w-full max-w-md space-y-8 rounded-xl bg-white p-8 shadow-lg">
		<div class="text-center">
			<h1 class="text-3xl font-bold text-gray-900">Notable Petals</h1>
			<p class="mt-2 text-sm text-gray-600">Create your account</p>
		</div>

		{#if error}
			<div class="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
		{/if}

		<form
			method="POST"
			action="?/signUp"
			use:enhance={() => {
				loading = true;
				error = '';
				return async ({ result, update }) => {
					loading = false;
					if (result.type === 'failure') {
						error = (result.data?.message as string) ?? 'Registration failed';
					} else {
						await update();
					}
				};
			}}
			class="space-y-6"
		>
			<div>
				<label for="name" class="block text-sm font-medium text-gray-700">Name</label>
				<input
					id="name"
					name="name"
					type="text"
					required
					class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
				/>
			</div>

			<div>
				<label for="email" class="block text-sm font-medium text-gray-700">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
				/>
			</div>

			<div>
				<label for="password" class="block text-sm font-medium text-gray-700">Password</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					minlength="8"
					class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
				/>
			</div>

			<button
				type="submit"
				disabled={loading}
				class="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
			>
				{loading ? 'Creating account...' : 'Register'}
			</button>
		</form>

		<p class="text-center text-sm text-gray-600">
			Already have an account?
			<a href="/auth/login" class="font-medium text-indigo-600 hover:text-indigo-500">Sign in</a>
		</p>
	</div>
</div>
