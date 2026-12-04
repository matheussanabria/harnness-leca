// Opens the shared "Novo projeto" dialog (EP-22.07), a plain module served by the UI, so every screen uses one form.
type OpenDialog = (options: { name: string }) => Promise<string | null>;

const MODULE_URL = "/js/shared/project-create-dialog.js";

export async function openCreateDialog(name: string): Promise<string | null> {
  const module = (await import(/* @vite-ignore */ MODULE_URL)) as { openProjectCreate: OpenDialog };
  return module.openProjectCreate({ name });
}
