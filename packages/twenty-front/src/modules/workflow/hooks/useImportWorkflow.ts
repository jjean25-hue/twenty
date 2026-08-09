import { useApolloCoreClient } from '@/object-metadata/hooks/useApolloCoreClient';
import { useCreateOneRecord } from '@/object-record/hooks/useCreateOneRecord';
import { useFindManyRecordsQuery } from '@/object-record/hooks/useFindManyRecordsQuery';
import { ACTIVATE_WORKFLOW_VERSION } from '@/workflow/graphql/mutations/activateWorkflowVersion';
import { CREATE_WORKFLOW_VERSION_STEP } from '@/workflow/graphql/mutations/createWorkflowVersionStep';
import { UPDATE_WORKFLOW_VERSION_TRIGGER } from '@/workflow/graphql/mutations/updateWorkflowVersionTrigger';
import { useMutation } from '@apollo/client/react';
import { CoreObjectNameSingular } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import {
  type ActivateWorkflowVersionMutation,
  type ActivateWorkflowVersionMutationVariables,
  type CreateWorkflowVersionStepMutation,
  type CreateWorkflowVersionStepMutationVariables,
  type UpdateWorkflowVersionTriggerMutation,
  type UpdateWorkflowVersionTriggerMutationVariables,
} from '~/generated/graphql';

export type ImportWorkflowJson = {
  name: string;
  trigger?: Record<string, unknown>;
  steps?: Array<Record<string, unknown>>;
  activateOnImport?: boolean;
};

export const useImportWorkflow = () => {
  const apolloCoreClient = useApolloCoreClient();

  const { createOneRecord: createOneWorkflow } = useCreateOneRecord({
    objectNameSingular: CoreObjectNameSingular.Workflow,
    recordGqlFields: {
      id: true,
      name: true,
      statuses: true,
      versions: {
        id: true,
        status: true,
      },
    },
  });

  const [updateTrigger] = useMutation<
    UpdateWorkflowVersionTriggerMutation,
    UpdateWorkflowVersionTriggerMutationVariables
  >(UPDATE_WORKFLOW_VERSION_TRIGGER, {
    client: apolloCoreClient,
  });

  const [createStep] = useMutation<
    CreateWorkflowVersionStepMutation,
    CreateWorkflowVersionStepMutationVariables
  >(CREATE_WORKFLOW_VERSION_STEP, {
    client: apolloCoreClient,
  });

  const [activateVersion] = useMutation<
    ActivateWorkflowVersionMutation,
    ActivateWorkflowVersionMutationVariables
  >(ACTIVATE_WORKFLOW_VERSION, {
    client: apolloCoreClient,
  });

  const { findManyRecordsQuery: findManyWorkflowsQuery } =
    useFindManyRecordsQuery({
      objectNameSingular: CoreObjectNameSingular.Workflow,
      recordGqlFields: {
        id: true,
        name: true,
        statuses: true,
        lastPublishedVersionId: true,
        versions: true,
      },
    });

  const importWorkflow = async (json: ImportWorkflowJson) => {
    const createdWorkflow = await createOneWorkflow({ name: json.name });

    if (!isDefined(createdWorkflow)) {
      throw new Error('Failed to create workflow');
    }

    const workflowId = createdWorkflow.id;

    const versions = (
      createdWorkflow as typeof createdWorkflow & {
        versions?: Array<{ id: string; status: string }>;
      }
    ).versions;

    const draftVersion = Array.isArray(versions)
      ? versions.find((v) => v.status === 'DRAFT')
      : undefined;

    if (!isDefined(draftVersion)) {
      throw new Error('No draft version found on newly created workflow');
    }

    const workflowVersionId = draftVersion.id;

    if (isDefined(json.trigger) && Object.keys(json.trigger).length > 0) {
      await updateTrigger({
        variables: {
          input: {
            workflowVersionId,
            trigger: json.trigger as never,
          },
        },
      });
    }

    if (isDefined(json.steps) && json.steps.length > 0) {
      for (const step of json.steps) {
        const stepType = step.type as string;
        if (!isDefined(stepType)) {
          continue;
        }

        await createStep({
          variables: {
            input: {
              workflowVersionId,
              stepType,
              defaultSettings: (step.settings ?? {}) as never,
              id: step.id as string | undefined,
            },
          },
        });
      }
    }

    if (json.activateOnImport === true) {
      await activateVersion({
        variables: { workflowVersionId },
        awaitRefetchQueries: true,
        refetchQueries: [
          {
            query: findManyWorkflowsQuery,
            variables: {},
          },
        ],
      });
    } else {
      await apolloCoreClient.refetchQueries({
        include: [findManyWorkflowsQuery],
      });
    }

    return { workflowId, workflowVersionId };
  };

  return { importWorkflow };
};
