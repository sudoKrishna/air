import { annotationSchema } from '../../../../../src/feedback.js'

export function GET() {
  return Response.json(annotationSchema)
}
