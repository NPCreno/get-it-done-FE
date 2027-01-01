import { ACCEPT } from "@/lib/files";
import { addFilesTo, pickFiles, type FilesTarget } from "@/lib/filesPanel";

/** What "Add file" in a row's options does; loaded when that menu opens. */
export async function addFile(to: FilesTarget): Promise<void> {
  const files = await pickFiles({ accept: ACCEPT });
  if (files.length) addFilesTo(to, files);
}
