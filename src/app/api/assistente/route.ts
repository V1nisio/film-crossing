import type { NextRequest } from 'next/server'
import { isAssistantAnswers, type AssistantAnswers } from '@/data/assistant'
import { badRequest, cachedJson, errorResponse, intParam, providerParams } from '@/lib/api'
import { getEngine } from '@/lib/engine'
import { getSource } from '@/lib/sources'
import { parseIntList } from '@/lib/utils'

/** GET /api/assistente?vibe=romance&tempo=curto&epoca=recente&origem=mundo&streamings=8&seed=123 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const answers: Partial<AssistantAnswers> = {
    vibe: (sp.get('vibe') ?? undefined) as AssistantAnswers['vibe'],
    tempo: (sp.get('tempo') ?? 'tanto-faz') as AssistantAnswers['tempo'],
    epoca: (sp.get('epoca') ?? 'tanto-faz') as AssistantAnswers['epoca'],
    origem: (sp.get('origem') ?? 'tanto-faz') as AssistantAnswers['origem'],
  }
  if (!isAssistantAnswers(answers)) return badRequest('Respostas do assistente inválidas.')
  try {
    const results = await getEngine(sp.get('motor')).assistant(getSource(), answers, {
      ...providerParams(sp),
      exclude: parseIntList(sp.get('excluir')),
      seed: intParam(sp, 'seed', 42),
    })
    return cachedJson({ results }, 'medio')
  } catch (err) {
    return errorResponse(err)
  }
}
