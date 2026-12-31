import { createProgress, loadArticle, startOver, touch } from '../article'
import type { ArticleLocationState } from '../articleState'
import type { ArticleItem } from '../useArticleList'
import { beginChoice, leaveChoice, restartStudy } from './study'
import { deletePastedArticle, saveProgress } from '@/utils/db/articles'
import { deleteCustomDict, restoreCustomDict } from '@/utils/db/custom-dicts'

/* What the list can do with an article of the user. */

/** From the first word, or from the first sentence for someone who only types. */
export async function restartOwn({ id, progress }: ArticleItem) {
  const article = await loadArticle(id)
  if (!article || !progress) return
  const { study } = progress
  await saveProgress({ ...startOver(article, progress), ...(study && { study: restartStudy(leaveChoice(study), article.lines) }) })
}

/** Without words so far, the user chooses them as after the paste, and otherwise changes them in the middle. Returns the way there. */
export async function chooseWordsOf({ id, progress }: ArticleItem): Promise<ArticleLocationState['way']> {
  const study = progress?.study
  if (study?.step === 'new') return 'pick'
  if (study && study.step !== 'typing' && study.words.length > 0) return 'choose'
  const article = await loadArticle(id)
  if (article) await saveProgress(touch({ ...createProgress(article), ...progress, study: beginChoice(study) }))
  return 'pick'
}

/** Its dictionary goes with it. Returns what brings both back. */
export async function deleteOwn({ id, progress }: ArticleItem): Promise<() => Promise<void>> {
  const undo = await deletePastedArticle(id)
  const dict = progress?.study?.dict
  if (dict) await deleteCustomDict(dict).catch((error) => console.error('删除文章的词典时出错：', error))
  return async () => {
    await undo()
    if (dict) await restoreCustomDict(dict).catch((error) => console.error('恢复文章的词典时出错：', error))
  }
}
