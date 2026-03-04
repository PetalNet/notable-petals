import { env } from '$env/dynamic/private';

export function getMasterKey(): string {
	const key = env.ENCRYPTION_MASTER_KEY;
	if (!key) throw new Error('ENCRYPTION_MASTER_KEY is not set');
	return key;
}
