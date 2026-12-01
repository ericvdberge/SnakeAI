/// <reference lib="webworker" />
// Web Worker entry: the only place the two layers meet.
// Training runs here so the dashboard keeps rendering at 60fps while the agent learns.
import { useTrainingWorker } from '../../layers/neural/app/composables/useTrainingWorker'
import { useSnakeEnvironment } from '../../layers/snake/app/composables/useSnakeEnvironment'

useTrainingWorker(self as DedicatedWorkerGlobalScope, config => useSnakeEnvironment(config))
