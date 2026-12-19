import {rm} from 'node:fs/promises'
import {join} from 'node:path'
export async function pruneGallery(out){
 for(const id of [1,2,3,9,16,17,18,25,28,29,30,32,33,34,35,39,40,41,42,43,44])await rm(join(out,'assets','gallery',String(id).padStart(2,'0')+'.webp'),{force:true})
}
