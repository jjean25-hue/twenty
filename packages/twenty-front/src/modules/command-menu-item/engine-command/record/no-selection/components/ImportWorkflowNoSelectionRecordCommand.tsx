import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { useSnackBar } from '@/ui/feedback/snack-bar-manager/hooks/useSnackBar';
import {
  type ImportWorkflowJson,
  useImportWorkflow,
} from '@/workflow/hooks/useImportWorkflow';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { useRef } from 'react';
import { AppPath, CoreObjectNameSingular } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { useNavigateApp } from '~/hooks/useNavigateApp';

export const ImportWorkflowNoSelectionRecordCommand = () => {
  const { importWorkflow } = useImportWorkflow();
  const navigate = useNavigateApp();
  const { enqueueSuccessSnackBar, enqueueErrorSnackBar } = useSnackBar();
  const { t } = useLingui();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!isDefined(file)) {
      return;
    }

    if (isDefined(fileInputRef.current)) {
      fileInputRef.current.value = '';
    }

    let json: ImportWorkflowJson;
    try {
      const text = await file.text();
      json = JSON.parse(text) as ImportWorkflowJson;
    } catch {
      enqueueErrorSnackBar({ message: t`Invalid JSON file` });
      return;
    }

    if (!isNonEmptyString(json.name)) {
      enqueueErrorSnackBar({
        message: t`Workflow JSON must include a "name" field`,
      });
      return;
    }

    try {
      const result = await importWorkflow(json);

      enqueueSuccessSnackBar({ message: t`Workflow imported successfully` });

      navigate(AppPath.RecordShowPage, {
        objectNameSingular: CoreObjectNameSingular.Workflow,
        objectRecordId: result.workflowId,
      });
    } catch {
      enqueueErrorSnackBar({ message: t`Failed to import workflow` });
    }
  };

  const handleExecute = () => {
    fileInputRef.current?.click();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <HeadlessEngineCommandWrapperEffect execute={handleExecute} />
    </>
  );
};
