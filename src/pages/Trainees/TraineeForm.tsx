import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Institute, Trade, Batch, Trainee } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { usePermissions } from '../../contexts/PermissionsContext';
import { ArrowLeft, Save, User, GraduationCap, Building2, Phone, Calendar, AlertCircle, ShieldAlert, CheckCircle2, Upload, Sparkles, Image as ImageIcon, X } from 'lucide-react';
import { format } from 'date-fns';
import { dataService } from '../../lib/dataService';
import { FormSkeleton } from '../../components/Skeleton';
import { useActionRunner, type ActionStep } from '../../hooks/useActionRunner';
import { ActionButton } from '../../components/ui/ActionButton';
import { ActionMessageError } from '../../lib/friendlyError';
import { toBn } from '../../lib/dateUtils';
import { transliterateBengaliToEnglish } from '../../lib/bengaliTransliteration';
import { isSafeImageUrl, sanitizeImageUrl } from '../../lib/imageUrlUtils';
import { TraineeAvatar } from '../../components/ui/TraineeAvatar';

const TraineeForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const preselectedBatchId = searchParams.get('batchId') || '';
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { hasPermission } = usePermissions();

  const returnPage = searchParams.get('returnPage') || sessionStorage.getItem('bnfe_trainee_return_page') || '1';
  const returnScroll = searchParams.get('returnScroll') || sessionStorage.getItem('bnfe_trainee_return_scroll') || '0';

  const handleReturn = () => {
    navigate(`/trainees?page=${returnPage}&scroll=${returnScroll}`);
  };

  const canPerformAction = id ? hasPermission('edit_trainee') : hasPermission('create_trainee');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fieldWarnings, setFieldWarnings] = useState<Record<string, string>>({});
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  const [institutes, setInstitutes] = useState<Institute[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  const [formData, setFormData] = useState<Partial<Trainee>>({
    traineeId: '',
    registrationNumber: '',
    nameEn: '',
    nameBn: '',
    fatherNameEn: '',
    fatherNameBn: '',
    motherNameEn: '',
    motherNameBn: '',
    dateOfBirth: '2008-01-01',
    gender: 'Male',
    nidOrBirthRegistration: '',
    mobileNumber: '',
    photoUrl: '',
    address: '',
    addressEn: '',
    permanentAddress: '',
    permanentAddressEn: '',
    presentAddress: '',
    presentAddressEn: '',
    sameAsPermanentAddress: false,
    lastClassCompleted: 'Class 7 (৭ম শ্রেণি)',
    previousSchoolName: '',
    yearOfDropout: '2023',
    reasonForDropout: 'আর্থিক অসচ্ছলতা ও পারিবারিক সমস্যা',
    instituteId: userProfile?.instituteId || '',
    tradeId: '',
    batchId: '',
    admissionDate: Date.now(),
    trainingStartDate: Date.now(),
    trainingEndDate: Date.now() + 180 * 24 * 60 * 60 * 1000,
    status: 'Active',
  });

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [instList, trdList, btcList, traineesList] = await Promise.all([
        dataService.getItems<Institute>('institutes'),
        dataService.getItems<Trade>('trades'),
        dataService.getItems<Batch>('batches'),
        dataService.getItems<Trainee>('trainees')
      ]);

      setInstitutes(instList);
      setTrades(trdList);
      setBatches(btcList);

      if (id) {
        const found = traineesList.find(t => t.id === id);
        if (found) {
          const perm = found.permanentAddress || found.address || '';
          const pres = found.presentAddress || found.address || '';
          const permEn = found.permanentAddressEn || found.addressEn || '';
          const presEn = found.presentAddressEn || found.addressEn || '';
          const same = found.sameAsPermanentAddress ?? (perm === pres && perm.length > 0);
          const foundBatch = btcList.find(b => b.id === found.batchId);
          // Hydrate with fallback for older records that may only have single fatherName / motherName
          const fNameBn = found.fatherNameBn || (found as any).fatherName || '';
          const fNameEn = found.fatherNameEn || (found as any).fatherName || '';
          const mNameBn = found.motherNameBn || (found as any).motherName || '';
          const mNameEn = found.motherNameEn || (found as any).motherName || '';

          setFormData({
            ...found,
            fatherNameBn: fNameBn,
            fatherNameEn: fNameEn,
            motherNameBn: mNameBn,
            motherNameEn: mNameEn,
            permanentAddress: perm,
            permanentAddressEn: permEn,
            presentAddress: pres,
            presentAddressEn: presEn,
            addressEn: found.addressEn || presEn || permEn,
            sameAsPermanentAddress: same,
            photoUrl: found.photoUrl || '',
            instituteId: found.instituteId || foundBatch?.instituteId || '',
            tradeId: found.tradeId || foundBatch?.tradeId || '',
          });
        } else {
          setError('প্রশিক্ষণার্থী পাওয়া যায়নি।');
        }
      } else {
        // Auto-generate Trainee ID sequentially (TR-1001, TR-1002, ...)
        const existingNumbers = traineesList
          .map(t => {
            const match = t.traineeId?.match(/\d+/);
            return match ? parseInt(match[0], 10) : 0;
          })
          .filter(n => !isNaN(n) && n > 0);

        const maxNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 1000;
        const nextIdNumber = maxNumber >= 1000 ? maxNumber + 1 : 1001;
        const autoTraineeId = `TR-${nextIdNumber}`;

        const assignedBatchId = preselectedBatchId || (userProfile?.role === 'Trainer' && userProfile?.batchId) || btcList[0]?.id || '';
        const assignedBatchObj = btcList.find(b => b.id === assignedBatchId);
        const assignedTrade = assignedBatchObj?.tradeId || '';
        const assignedInst = assignedBatchObj?.instituteId || userProfile?.instituteId || '';

        setFormData(prev => ({
          ...prev,
          traineeId: autoTraineeId,
          registrationNumber: '',
          permanentAddress: '',
          permanentAddressEn: '',
          presentAddress: '',
          presentAddressEn: '',
          addressEn: '',
          sameAsPermanentAddress: false,
          photoUrl: '',
          instituteId: assignedInst,
          tradeId: assignedTrade,
          batchId: assignedBatchId,
          trainingStartDate: assignedBatchObj?.startDate ? new Date(assignedBatchObj.startDate).getTime() : Date.now(),
          trainingEndDate: assignedBatchObj?.endDate ? new Date(assignedBatchObj.endDate).getTime() : (Date.now() + 180 * 86400000),
        }));
      }
    } catch (err) {
      console.warn("Notice fetching data for trainee form:", err);
    } finally {
      setLoading(false);
    }
  };

  const selectedBatch = useMemo(() => {
    return batches.find(b => b.id === formData.batchId);
  }, [batches, formData.batchId]);

  const selectedTrade = useMemo(() => {
    const trdId = selectedBatch?.tradeId || formData.tradeId;
    return trades.find(t => t.id === trdId);
  }, [trades, selectedBatch, formData.tradeId]);

  const selectedInstitute = useMemo(() => {
    const instId = selectedBatch?.instituteId || formData.instituteId;
    return institutes.find(i => i.id === instId);
  }, [institutes, selectedBatch, formData.instituteId]);

  const handleBatchSelect = (batchId: string) => {
    const targetBatch = batches.find(b => b.id === batchId);
    setFormData(prev => ({
      ...prev,
      batchId,
      tradeId: targetBatch?.tradeId || '',
      instituteId: targetBatch?.instituteId || '',
      trainingStartDate: targetBatch?.startDate ? new Date(targetBatch.startDate).getTime() : prev.trainingStartDate,
      trainingEndDate: targetBatch?.endDate ? new Date(targetBatch.endDate).getTime() : prev.trainingEndDate,
    }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Helper regex tests
  const hasEnglish = (text: string) => /[a-zA-Z]/.test(text);
  const hasBengali = (text: string) => /[\u0980-\u09FF]/.test(text);

  // Bengali-only input handler: rejects English letters
  const handleBengaliChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (hasEnglish(value)) {
      // Strip English letters
      const sanitized = value.replace(/[a-zA-Z]/g, '');
      setFormData(prev => ({ ...prev, [name]: sanitized }));
      setFieldWarnings(prev => ({
        ...prev,
        [name]: 'বাংলা ফিল্ডে ইংরেজি অক্ষর লেখা যাবে না (ইংরেজি বর্ণ স্বয়ংক্রিয়ভাবে বর্জন করা হয়েছে)।'
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
      setFieldWarnings(prev => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  // English-only input handler: rejects Bengali characters
  const handleEnglishChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (hasBengali(value)) {
      // Strip Bengali characters
      const sanitized = value.replace(/[\u0980-\u09FF]/g, '');
      setFormData(prev => ({ ...prev, [name]: sanitized }));
      setFieldWarnings(prev => ({
        ...prev,
        [name]: 'ইংরেজি ফিল্ডে বাংলা অক্ষর লেখা যাবে না (বাংলা বর্ণ স্বয়ংক্রিয়ভাবে বর্জন করা হয়েছে)।'
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
      setFieldWarnings(prev => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handlePermanentAddressChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setFormData(prev => ({
      ...prev,
      permanentAddress: value,
      presentAddress: prev.sameAsPermanentAddress ? value : prev.presentAddress,
      address: prev.sameAsPermanentAddress ? value : (prev.presentAddress || value)
    }));
  };

  const handlePresentAddressChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setFormData(prev => ({
      ...prev,
      presentAddress: value,
      sameAsPermanentAddress: false,
      address: value || prev.permanentAddress || ''
    }));
  };

  const handleSameAddressToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isChecked = e.target.checked;
    setFormData(prev => {
      const perm = prev.permanentAddress || '';
      const permEn = prev.permanentAddressEn || '';
      return {
        ...prev,
        sameAsPermanentAddress: isChecked,
        presentAddress: isChecked ? perm : prev.presentAddress,
        presentAddressEn: isChecked ? permEn : prev.presentAddressEn,
        address: isChecked ? perm : (prev.presentAddress || perm),
        addressEn: isChecked ? permEn : (prev.presentAddressEn || permEn),
      };
    });
  };

  const handlePermanentAddressEnChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setFormData(prev => ({
      ...prev,
      permanentAddressEn: value,
      presentAddressEn: prev.sameAsPermanentAddress ? value : prev.presentAddressEn,
      addressEn: prev.sameAsPermanentAddress ? value : (prev.presentAddressEn || value),
    }));
  };

  const handlePresentAddressEnChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setFormData(prev => ({
      ...prev,
      presentAddressEn: value,
      addressEn: value || prev.permanentAddressEn || '',
    }));
  };

  const handleAutoTransliterateAddress = () => {
    setFormData(prev => {
      const permBn = prev.permanentAddress || prev.address || '';
      const presBn = prev.sameAsPermanentAddress ? permBn : (prev.presentAddress || prev.address || '');
      const permEn = transliterateBengaliToEnglish(permBn);
      const presEn = prev.sameAsPermanentAddress ? permEn : transliterateBengaliToEnglish(presBn);
      return {
        ...prev,
        permanentAddressEn: permEn,
        presentAddressEn: presEn,
        addressEn: presEn || permEn,
      };
    });
  };

  const validateBeforeSave = (): boolean => {
    setError('');
    if (formRef.current && !formRef.current.reportValidity()) {
      return false;
    }

    const traineeIdVal = formData.traineeId?.trim() || '';
    if (!traineeIdVal) {
      setError('প্রশিক্ষণার্থী আইডি (Trainee ID) প্রদান করুন।');
      return false;
    }

    if (!formData.nameBn?.trim()) {
      setError('শিক্ষার্থীর নাম বাংলায় প্রদান করুন।');
      return false;
    }
    if (!formData.nameEn?.trim()) {
      setError('শিক্ষার্থীর নাম ইংরেজিতে প্রদান করুন।');
      return false;
    }
    if (hasEnglish(formData.nameBn)) {
      setError('শিক্ষার্থীর বাংলা নামের ফিল্ডে কোনো ইংরেজি অক্ষর থাকা যাবে না।');
      return false;
    }
    if (hasBengali(formData.nameEn)) {
      setError('শিক্ষার্থীর ইংরেজি নামের ফিল্ডে কোনো বাংলা অক্ষর থাকা যাবে না।');
      return false;
    }

    if (!formData.fatherNameBn?.trim()) {
      setError('পিতার নাম বাংলায় প্রদান করুন।');
      return false;
    }
    if (!formData.fatherNameEn?.trim()) {
      setError('পিতার নাম ইংরেজিতে প্রদান করুন।');
      return false;
    }
    if (hasEnglish(formData.fatherNameBn)) {
      setError('পিতার বাংলা নামের ফিল্ডে কোনো ইংরেজি অক্ষর থাকা যাবে না।');
      return false;
    }
    if (hasBengali(formData.fatherNameEn)) {
      setError('পিতার ইংরেজি নামের ফিল্ডে কোনো বাংলা অক্ষর থাকা যাবে না।');
      return false;
    }

    if (!formData.motherNameBn?.trim()) {
      setError('মাতার নাম বাংলায় প্রদান করুন।');
      return false;
    }
    if (!formData.motherNameEn?.trim()) {
      setError('মাতার নাম ইংরেজিতে প্রদান করুন।');
      return false;
    }
    if (hasEnglish(formData.motherNameBn)) {
      setError('মাতার বাংলা নামের ফিল্ডে কোনো ইংরেজি অক্ষর থাকা যাবে না।');
      return false;
    }
    if (hasBengali(formData.motherNameEn)) {
      setError('মাতার ইংরেজি নামের ফিল্ডে কোনো বাংলা অক্ষর থাকা যাবে না।');
      return false;
    }

    if (!formData.mobileNumber || formData.mobileNumber.length < 11) {
      setError('সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন।');
      return false;
    }

    if (!formData.batchId) {
      setError('প্রশিক্ষণার্থীর জন্য অবশ্যই একটি প্রশিক্ষণ ব্যাচ নির্বাচন করতে হবে।');
      return false;
    }

    if (userProfile?.role === 'Trainer' && userProfile.batchId && formData.batchId !== userProfile.batchId) {
      setError('অননুমোদিত পদক্ষেপ: প্রশিক্ষক শুধুমাত্র তাঁর নির্ধারিত ব্যাচে প্রশিক্ষণার্থী যোগ বা সম্পাদনা করতে পারবেন।');
      return false;
    }

    const targetBatch = batches.find(b => b.id === formData.batchId);
    if (!targetBatch) {
      setError('নির্বাচিত ব্যাচটি ডাটাবেজে পাওয়া যায়নি। অনুগ্রহ করে একটি বৈধ ব্যাচ নির্বাচন করুন।');
      return false;
    }

    if (!formData.permanentAddress?.trim() && !formData.address?.trim()) {
      setError('স্থায়ী ঠিকানা পূরণ করুন।');
      return false;
    }

    if (!formData.presentAddress?.trim() && !formData.sameAsPermanentAddress && !formData.address?.trim()) {
      setError('বর্তমান ঠিকানা পূরণ করুন অথবা "স্থায়ী ঠিকানার অনুরূপ" নির্বাচন করুন।');
      return false;
    }

    const rawPhotoUrl = (formData.photoUrl || '').trim();
    if (rawPhotoUrl && !isSafeImageUrl(rawPhotoUrl)) {
      setError('ছবির লিংক (Photo URL) অবশ্যই বৈধ http:// বা https:// ইমেজ লিংক হতে হবে।');
      return false;
    }

    return true;
  };

  const traineeSteps: ActionStep<any>[] = useMemo(
    () => [
      {
        id: 'validate-trainee-uniqueness',
        label: 'আইডি ও ব্যাচ ধারণক্ষমতা যাচাই',
        run: async (report) => {
          const regNo = formData.registrationNumber?.trim() || '';
          const traineeIdVal = formData.traineeId?.trim() || '';
          const targetBatch = batches.find(b => b.id === formData.batchId);

          if (regNo) {
            const isRegTaken = await dataService.isRegistrationNumberTaken(regNo, id);
            if (isRegTaken) {
              throw new ActionMessageError(
                `রেজিস্ট্রেশন নম্বরটি ('${regNo}') ইতোমধ্যে অন্য শিক্ষার্থীর জন্য ব্যবহৃত হয়েছে। ভিন্ন বা ইউনিক রেজিস্ট্রেশন নম্বর প্রদান করুন।`
              );
            }
          }

          const isIdTaken = await dataService.isTraineeIdTaken(traineeIdVal, id);
          if (isIdTaken) {
            throw new ActionMessageError(
              `প্রশিক্ষণার্থী আইডি ('${traineeIdVal}') ইতোমধ্যে ডাটাবেজে বিদ্যমান। ইউনিক আইডি ব্যবহার করুন।`
            );
          }

          report('আইডি ও রেজিস্ট্রেশন যাচাই হয়েছে');

          const duplicateCheck = await dataService.checkDuplicateTrainee(
            formData.nidOrBirthRegistration || '',
            formData.mobileNumber || '',
            id
          );
          if (duplicateCheck.isDuplicate) {
            throw new ActionMessageError(
              duplicateCheck.reason || 'এই শিক্ষার্থীর তথ্য দিয়ে ইতোমধ্যে অন্য একটি ব্যাচে ভর্তি রয়েছে।'
            );
          }

          let capacityText = 'তথ্য যাচাই সম্পন্ন';
          if (!id || (id && formData.batchId !== targetBatch?.id)) {
            const capacityCheck = await dataService.checkBatchCapacity(formData.batchId || '', id);
            if (capacityCheck.isFull) {
              throw new ActionMessageError(
                `নির্বাচিত ব্যাচের ধারণক্ষমতা (${toBn(capacityCheck.maxCapacity)} জন) পূর্ণ হয়ে গেছে। অন্য ব্যাচ নির্বাচন করুন।`
              );
            }
            capacityText = `আসন ${toBn(capacityCheck.currentCount + 1)}/${toBn(capacityCheck.maxCapacity)}`;
          }

          return { capacityText };
        },
        describe: (res: { capacityText: string }) => res.capacityText,
      },
      {
        id: 'save-trainee-doc',
        label: id ? 'শিক্ষার্থীর তথ্য হালনাগাদ' : 'শিক্ষার্থী নিবন্ধন সংরক্ষণ',
        run: async () => {
          const targetBatch = batches.find(b => b.id === formData.batchId);
          const resolvedTradeId = targetBatch?.tradeId || formData.tradeId || '';
          const resolvedInstituteId = targetBatch?.instituteId || formData.instituteId || '';
          const traineeIdToSave = id || `TRN-${Date.now().toString().slice(-5)}`;
          const permAddr = formData.permanentAddress?.trim() || formData.address?.trim() || '';
          const presAddr = formData.sameAsPermanentAddress
            ? permAddr
            : formData.presentAddress?.trim() || permAddr;
          const permAddrEn = (formData.permanentAddressEn || '').trim();
          const presAddrEn = formData.sameAsPermanentAddress
            ? permAddrEn
            : (formData.presentAddressEn || '').trim() || permAddrEn;

          const savedTrainee: Trainee = {
            id: traineeIdToSave,
            traineeId: formData.traineeId || `TR-${Date.now().toString().slice(-4)}`,
            registrationNumber: (formData.registrationNumber || '').trim(),
            nameEn: formData.nameEn || '',
            nameBn: formData.nameBn || '',
            fatherNameEn: formData.fatherNameEn || '',
            fatherNameBn: formData.fatherNameBn || '',
            motherNameEn: formData.motherNameEn || '',
            motherNameBn: formData.motherNameBn || '',
            dateOfBirth: formData.dateOfBirth || '2008-01-01',
            gender: (formData.gender as any) || 'Male',
            nidOrBirthRegistration: formData.nidOrBirthRegistration || '',
            mobileNumber: formData.mobileNumber || '',
            address: presAddr || permAddr,
            addressEn: presAddrEn || permAddrEn,
            permanentAddress: permAddr,
            permanentAddressEn: permAddrEn,
            presentAddress: presAddr,
            presentAddressEn: presAddrEn,
            sameAsPermanentAddress: !!formData.sameAsPermanentAddress,
            photoUrl: sanitizeImageUrl(formData.photoUrl),
            lastClassCompleted: formData.lastClassCompleted || '',
            previousSchoolName: formData.previousSchoolName || '',
            yearOfDropout: formData.yearOfDropout || '',
            reasonForDropout: formData.reasonForDropout || '',
            instituteId: resolvedInstituteId,
            tradeId: resolvedTradeId,
            batchId: formData.batchId || '',
            admissionDate: formData.admissionDate || Date.now(),
            trainingStartDate:
              formData.trainingStartDate ||
              (targetBatch?.startDate ? new Date(targetBatch.startDate).getTime() : Date.now()),
            trainingEndDate:
              formData.trainingEndDate ||
              (targetBatch?.endDate
                ? new Date(targetBatch.endDate).getTime()
                : Date.now() + 180 * 86400000),
            status: (formData.status as any) || 'Active',
            createdAt: id ? formData.createdAt || Date.now() : Date.now(),
          };

          await dataService.saveItem('trainees', savedTrainee, {
            actor: userProfile
              ? {
                  userId: userProfile.id || '',
                  user: userProfile.name || 'User',
                  userRole: userProfile.role || '',
                }
              : undefined,
          });

          return {
            displayName: savedTrainee.nameBn || savedTrainee.nameEn || savedTrainee.traineeId,
            isEdit: Boolean(id),
          };
        },
        describe: (res: { displayName: string; isEdit: boolean }) =>
          res.isEdit ? `${res.displayName} হালনাগাদ হয়েছে` : `${res.displayName} নিবন্ধিত হয়েছে`,
      },
    ],
    [batches, formData, id, userProfile]
  );

  const saveRunner = useActionRunner(traineeSteps);
  const isFormLocked =
    saveRunner.phase === 'running' ||
    saveRunner.phase === 'waiting' ||
    saveRunner.phase === 'success';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateBeforeSave()) return;
    await saveRunner.run();
  };

  const availableBatches = useMemo(() => {
    return batches.filter(
      b => userProfile?.role !== 'Trainer' || !userProfile?.batchId || b.id === userProfile.batchId
    );
  }, [batches, userProfile]);

  if (loading) {
    return (
      <div className="py-6">
        <FormSkeleton sections={3} />
      </div>
    );
  }

  if (!canPerformAction) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-theme-surface border border-theme-danger-border rounded-2xl shadow-xs text-center space-y-4">
        <div className="w-14 h-14 bg-theme-danger-soft text-theme-danger rounded-full flex items-center justify-center mx-auto border border-theme-danger-border">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-lg font-bold text-theme-text-primary">অনুমতি নেই (Permission Denied)</h2>
        <p className="text-sm text-theme-text-secondary">
          আপনার বর্তমান রোলের অধীনে প্রশিক্ষণার্থী {id ? 'সম্পাদনা' : 'নিবন্ধন'} করার অনুমতি নেই।
        </p>
        <button
          onClick={handleReturn}
          className="inline-flex items-center px-4 py-2 bg-theme-primary text-theme-primary-fg text-xs font-semibold rounded-xl hover:bg-theme-primary-hover transition cursor-pointer"
        >
          প্রশিক্ষণার্থী তালিকায় ফিরে যান
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Back button and page title */}
      <div className="flex items-center space-x-3">
        <button
          type="button"
          onClick={handleReturn}
          className="p-2.5 rounded-xl border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-theme-text-secondary transition shadow-2xs cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-theme-text-primary">
            {id ? 'প্রশিক্ষণার্থী তথ্য সম্পাদনা (Edit Trainee)' : 'নতুন প্রশিক্ষণার্থী নিবন্ধন (Trainee Registration)'}
          </h1>
          <p className="text-xs text-theme-text-secondary mt-0.5">
            অষ্টম শ্রেণির পূর্বে ড্রপআউট শিক্ষার্থীদের বৃত্তিমূলক প্রশিক্ষণ ফর্ম
          </p>
        </div>
      </div>

      {!id && (
        <div className="bg-theme-primary-soft border border-theme-primary-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="flex items-center space-x-3 text-theme-text-primary">
            <div className="p-2 bg-theme-primary text-theme-primary-fg rounded-xl shrink-0 shadow-2xs">
              <Upload size={16} />
            </div>
            <div>
              <strong className="text-sm font-bold block text-theme-primary-soft-fg">একসাথে একাধিক শিক্ষার্থীর তথ্য আপলোড করতে চান?</strong>
              <p className="text-theme-text-secondary mt-0.5">এক্সেল (.xlsx) বা সিএসভি (.csv) স্প্রেডশিটের মাধ্যমে এক ক্লিকে বাল্ক ইনপুট সম্পন্ন করুন।</p>
            </div>
          </div>
          <Link
            to="/trainees"
            className="px-4 py-2 bg-theme-primary hover:bg-theme-primary-hover active:scale-95 text-theme-primary-fg font-bold rounded-xl transition shadow-2xs shrink-0 self-start sm:self-auto flex items-center space-x-1.5"
          >
            <span>বাল্ক আপলোড করুন</span>
            <span>→</span>
          </Link>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-theme-danger-soft border border-theme-danger-border text-theme-danger text-sm flex items-start space-x-2.5">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-theme-danger" />
          <span>{error}</span>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isFormLocked} className="space-y-6 disabled:opacity-90">
        {/* Section 1: Official & Training Details */}
        <div className="bg-theme-surface p-6 sm:p-7 rounded-2xl border border-theme-border shadow-xs space-y-5">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-theme-border">
            <Building2 className="text-theme-primary" size={20} />
            <h2 className="font-bold text-theme-text-primary text-base">১. প্রাতিষ্ঠানিক ও ভর্তি তথ্য (Official Training Info)</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                প্রশিক্ষণার্থী আইডি (Trainee ID - Auto)
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  value={formData.traineeId}
                  className="w-full px-3 py-2 bg-theme-primary-soft border border-theme-primary-border rounded-xl text-sm font-mono text-theme-primary-soft-fg font-semibold focus:outline-none tabular-nums"
                />
                <span className="absolute right-2.5 top-2 text-[10px] bg-theme-surface text-theme-primary border border-theme-primary-border px-1.5 py-0.5 rounded font-sans font-medium">
                  স্বয়ংক্রিয়
                </span>
              </div>
              <p className="text-[11px] text-theme-text-muted mt-1">আইডি স্বয়ংক্রিয়ভাবে নির্ধারিত</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-theme-text-primary">
                  রেজিস্ট্রেশন নম্বর (Registration No)
                </label>
                <span className="text-[10px] text-theme-warning bg-theme-warning-soft px-1.5 py-0.5 rounded border border-theme-warning-border font-medium">
                  ঐচ্ছিক / পরবর্তীতে আপডেটযোগ্য
                </span>
              </div>
              <input
                type="text"
                name="registrationNumber"
                value={formData.registrationNumber || ''}
                onChange={handleChange}
                placeholder="যেমন: REG-10025 (প্রাথমিক পর্যায়ে ফাঁকা রাখা যাবে)"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm font-mono focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none tabular-nums"
              />
              <p className="text-[11px] text-theme-text-secondary mt-1">
                প্রাথমিক ভর্তির সময় এটি ফাঁকা রাখা যাবে। রেজিস্ট্রেশন প্রক্রিয়া সম্পন্ন হলে পরবর্তীতে ইউনিক নম্বর হিসেবে আপডেট করা যাবে।
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">বর্তমান স্ট্যাটাস (Status)</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none cursor-pointer"
              >
                <option value="Active">সক্রিয় (Active)</option>
                <option value="Completed">সম্পন্ন (Completed)</option>
                <option value="Dropped Out">ঝরে পড়া (Dropped Out)</option>
              </select>
              <p className="text-[11px] text-theme-text-muted mt-1">প্রশিক্ষণার্থী ভর্তি স্ট্যাটাস</p>
            </div>

            {/* Batch Selection (Single primary enrollment field) */}
            <div className="sm:col-span-2 lg:col-span-3 pt-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-theme-text-primary">
                  প্রশিক্ষণ ব্যাচ নির্বাচন (Enrollment Batch) *
                </label>
                {batches.length === 0 && (
                  <Link to="/batches" className="text-xs text-theme-primary font-semibold hover:underline">
                    + নতুন ব্যাচ তৈরি করুন
                  </Link>
                )}
              </div>
              <select
                required
                name="batchId"
                value={formData.batchId}
                onChange={e => handleBatchSelect(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-theme-border-strong rounded-xl text-sm font-medium focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none cursor-pointer bg-theme-surface text-theme-text-primary"
              >
                <option value="">-- ব্যাচ নির্বাচন করুন --</option>
                {availableBatches.map(b => {
                  const bTrade = trades.find(t => t.id === b.tradeId);
                  const bInst = institutes.find(i => i.id === b.instituteId);
                  return (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.batchCode || b.id}){bTrade ? ` • ট্রেড: ${bTrade.name}` : ''}{bInst ? ` • কেন্দ্র: ${bInst.name}` : ''}
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-theme-text-secondary mt-1">
                একজন শিক্ষার্থী মূলত একটি ব্যাচের অধীন নিবন্ধিত হয়। আলাদাভাবে প্রতিষ্ঠান ও ট্রেড নির্বাচন করার প্রয়োজন নেই; নির্বাচিত ব্যাচের ডাটা হতে প্রতিষ্ঠান ও ট্রেড স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।
              </p>
            </div>

            {/* Auto-resolved Batch Details Info Banner */}
            {selectedBatch && (
              <div className="sm:col-span-2 lg:col-span-3 p-4 bg-theme-primary-soft border border-theme-primary-border rounded-2xl animate-fadeIn space-y-2.5">
                <div className="flex items-center justify-between border-b border-theme-primary-border pb-2">
                  <span className="text-xs font-bold text-theme-primary-soft-fg flex items-center space-x-1.5">
                    <CheckCircle2 size={16} className="text-theme-primary shrink-0" />
                    <span>নির্বাচিত ব্যাচ হতে স্বয়ংক্রিয়ভাবে নির্ধারিত তথ্য (Auto-linked Details):</span>
                  </span>
                  <span className="text-[11px] font-semibold text-theme-primary-soft-fg bg-theme-surface px-2 py-0.5 rounded-md border border-theme-primary-border tabular-nums">
                    কোড: {selectedBatch.batchCode || selectedBatch.id}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="bg-theme-surface p-3 rounded-xl border border-theme-primary-border">
                    <span className="text-[11px] text-theme-text-secondary block flex items-center space-x-1">
                      <GraduationCap size={13} className="text-theme-primary" />
                      <span>বৃত্তিমূলক ট্রেড (Trade):</span>
                    </span>
                    <strong className="text-theme-text-primary text-xs mt-1 block">
                      {selectedTrade ? `${selectedTrade.name} (${selectedTrade.code || ''})` : (selectedBatch.tradeId ? `ট্রেড আইডি: ${selectedBatch.tradeId}` : 'ব্যাচে ট্রেড বরাদ্দ নেই')}
                    </strong>
                  </div>

                  <div className="bg-theme-surface p-3 rounded-xl border border-theme-primary-border">
                    <span className="text-[11px] text-theme-text-secondary block flex items-center space-x-1">
                      <Building2 size={13} className="text-theme-primary" />
                      <span>প্রশিক্ষণ কেন্দ্র (প্রতিষ্ঠান):</span>
                    </span>
                    <strong className="text-theme-text-primary text-xs mt-1 block">
                      {selectedInstitute ? `${selectedInstitute.name} (${selectedInstitute.code || selectedInstitute.id})` : (selectedBatch.instituteId ? `প্রতিষ্ঠান আইডি: ${selectedBatch.instituteId}` : 'ব্যাচে প্রতিষ্ঠান বরাদ্দ নেই')}
                    </strong>
                  </div>

                  <div className="bg-theme-surface p-3 rounded-xl border border-theme-primary-border">
                    <span className="text-[11px] text-theme-text-secondary block flex items-center space-x-1">
                      <Calendar size={13} className="text-theme-primary" />
                      <span>অর্থবছর ও ধারণক্ষমতা:</span>
                    </span>
                    <strong className="text-theme-text-primary text-xs mt-1 block tabular-nums">
                      {selectedBatch.fiscalYear || '২০২৫-২০২৬'} • আসন: {selectedBatch.maxTrainees || 30} জন
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Personal Details */}
        <div className="bg-theme-surface p-6 sm:p-7 rounded-2xl border border-theme-border shadow-xs space-y-5">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-theme-border">
            <User className="text-theme-info" size={20} />
            <h2 className="font-bold text-theme-text-primary text-base">২. শিক্ষার্থীর ব্যক্তিগত তথ্য (Personal Information)</h2>
          </div>

          {/* Dual Inputs for Name, Father Name, Mother Name */}
          <div className="space-y-4">
            {/* 1. Trainee Full Name Dual Inputs Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-theme-text-primary">
                  ১. শিক্ষার্থীর পূর্ণ নাম (Trainee Full Name) <span className="text-theme-danger">*</span>
                </label>
                <span className="text-[11px] text-theme-text-secondary font-medium">বাংলা ও ইংরেজি উভয় আবশ্যক</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5 bg-theme-surface-subtle border border-theme-border rounded-2xl">
                {/* Bangla Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-primary focus-within:ring-2 focus-within:ring-theme-primary/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-primary-soft text-theme-primary-soft-fg border-r border-theme-border shrink-0 select-none">
                      বাংলা
                    </span>
                    <input
                      required
                      type="text"
                      name="nameBn"
                      value={formData.nameBn || ''}
                      onChange={handleBengaliChange}
                      placeholder="বাংলায় নাম লিখুন (যেমন: মোঃ শাকিল আহমেদ)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent"
                    />
                  </div>
                  {fieldWarnings.nameBn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.nameBn}</span>
                    </p>
                  )}
                </div>

                {/* English Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-info focus-within:ring-2 focus-within:ring-theme-info/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-info-soft text-theme-info border-r border-theme-border shrink-0 select-none">
                      English
                    </span>
                    <input
                      required
                      type="text"
                      name="nameEn"
                      value={formData.nameEn || ''}
                      onChange={handleEnglishChange}
                      placeholder="Enter name in English (e.g. Md. Shakil Ahmed)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent font-sans"
                    />
                  </div>
                  {fieldWarnings.nameEn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.nameEn}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Father's Name Dual Inputs Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-theme-text-primary">
                  ২. পিতার নাম (Father's Name) <span className="text-theme-danger">*</span>
                </label>
                <span className="text-[11px] text-theme-text-secondary font-medium">বাংলা ও ইংরেজি উভয় আবশ্যক</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5 bg-theme-surface-subtle border border-theme-border rounded-2xl">
                {/* Bangla Father Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-primary focus-within:ring-2 focus-within:ring-theme-primary/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-primary-soft text-theme-primary-soft-fg border-r border-theme-border shrink-0 select-none">
                      বাংলা
                    </span>
                    <input
                      required
                      type="text"
                      name="fatherNameBn"
                      value={formData.fatherNameBn || ''}
                      onChange={handleBengaliChange}
                      placeholder="বাংলায় পিতার নাম লিখুন (যেমন: মোঃ রফিকুল ইসলাম)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent"
                    />
                  </div>
                  {fieldWarnings.fatherNameBn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.fatherNameBn}</span>
                    </p>
                  )}
                </div>

                {/* English Father Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-info focus-within:ring-2 focus-within:ring-theme-info/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-info-soft text-theme-info border-r border-theme-border shrink-0 select-none">
                      English
                    </span>
                    <input
                      required
                      type="text"
                      name="fatherNameEn"
                      value={formData.fatherNameEn || ''}
                      onChange={handleEnglishChange}
                      placeholder="Enter father's name in English (e.g. Md. Rafiqul Islam)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent font-sans"
                    />
                  </div>
                  {fieldWarnings.fatherNameEn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.fatherNameEn}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Mother's Name Dual Inputs Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-theme-text-primary">
                  ৩. মাতার নাম (Mother's Name) <span className="text-theme-danger">*</span>
                </label>
                <span className="text-[11px] text-theme-text-secondary font-medium">বাংলা ও ইংরেজি উভয় আবশ্যক</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5 bg-theme-surface-subtle border border-theme-border rounded-2xl">
                {/* Bangla Mother Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-primary focus-within:ring-2 focus-within:ring-theme-primary/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-primary-soft text-theme-primary-soft-fg border-r border-theme-border shrink-0 select-none">
                      বাংলা
                    </span>
                    <input
                      required
                      type="text"
                      name="motherNameBn"
                      value={formData.motherNameBn || ''}
                      onChange={handleBengaliChange}
                      placeholder="বাংলায় মাতার নাম লিখুন (যেমন: মোসাঃ রহিমা বেগম)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent"
                    />
                  </div>
                  {fieldWarnings.motherNameBn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.motherNameBn}</span>
                    </p>
                  )}
                </div>

                {/* English Mother Name */}
                <div>
                  <div className="flex rounded-xl shadow-2xs border border-theme-border-strong focus-within:border-theme-info focus-within:ring-2 focus-within:ring-theme-info/20 bg-theme-surface overflow-hidden transition">
                    <span className="inline-flex items-center px-3 text-xs font-semibold bg-theme-info-soft text-theme-info border-r border-theme-border shrink-0 select-none">
                      English
                    </span>
                    <input
                      required
                      type="text"
                      name="motherNameEn"
                      value={formData.motherNameEn || ''}
                      onChange={handleEnglishChange}
                      placeholder="Enter mother's name in English (e.g. Mst. Rahima Begum)"
                      className="w-full px-3 py-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none bg-transparent font-sans"
                    />
                  </div>
                  {fieldWarnings.motherNameEn && (
                    <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{fieldWarnings.motherNameEn}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-theme-border">

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">জন্ম তারিখ *</label>
              <input
                required
                type="date"
                name="dateOfBirth"
                value={formData.dateOfBirth}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">লিঙ্গ (Gender) *</label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none cursor-pointer"
              >
                <option value="Male">পুরুষ (Male)</option>
                <option value="Female">নারী (Female)</option>
                <option value="Other">অন্যান্য (Other)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">জন্ম নিবন্ধন / এনআইডি নম্বর *</label>
              <input
                required
                type="text"
                name="nidOrBirthRegistration"
                value={formData.nidOrBirthRegistration}
                onChange={handleChange}
                placeholder="১৭ ডিজিটের জন্ম নিবন্ধন বা এনআইডি"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">মোবাইল নম্বর *</label>
              <input
                required
                type="tel"
                name="mobileNumber"
                value={formData.mobileNumber}
                onChange={handleChange}
                placeholder="017xxxxxxxx"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none font-mono tabular-nums"
              />
            </div>

            {/* Trainee Photo URL (Optional with Round Live Preview) */}
            <div className="sm:col-span-2 p-3.5 bg-theme-surface-subtle border border-theme-border rounded-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                <div className="flex items-center space-x-3 shrink-0">
                  <TraineeAvatar
                    photoUrl={formData.photoUrl}
                    name={formData.nameBn || formData.nameEn}
                    gender={formData.gender}
                    brnVerified={formData.is_brn_verified}
                    showBrnBadge={Boolean(id)}
                    sizeClass="w-16 h-16"
                    badgeSizeClass="w-3.5 h-3.5"
                    className="shadow-xs ring-2 ring-theme-surface"
                    onImageErrorChange={setPhotoLoadError}
                  />
                  <div className="sm:hidden">
                    <span className="text-xs font-bold text-theme-text-primary block">
                      ছবির লিংক (Photo URL)
                    </span>
                    <span className="text-[11px] text-theme-text-muted">ঐচ্ছিক • গোলাকার প্রিভিউ</span>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="hidden sm:flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-theme-text-secondary flex items-center space-x-1.5">
                      <ImageIcon size={14} className="text-theme-info" />
                      <span>ছবির লিংক (Photo URL)</span>
                    </label>
                    <span className="text-[11px] text-theme-text-muted">ঐচ্ছিক • তালিকায় গোলাকার আকারে দেখাবে</span>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="url"
                      name="photoUrl"
                      value={formData.photoUrl || ''}
                      onChange={handleChange}
                      placeholder="https://example.com/photos/trainee.jpg"
                      className="w-full pl-3 pr-9 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none font-mono"
                    />
                    {formData.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, photoUrl: '' }))}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-theme-text-muted hover:text-theme-danger rounded-lg transition cursor-pointer"
                        title="ছবির লিংক মুছুন"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  {formData.photoUrl?.trim() ? (
                    !isSafeImageUrl(formData.photoUrl) ? (
                      <p className="text-[11px] text-theme-danger mt-1 flex items-center space-x-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>সঠিক http:// বা https:// ইমেজ লিংক দিন।</span>
                      </p>
                    ) : photoLoadError ? (
                      <p className="text-[11px] text-theme-warning mt-1 flex items-center space-x-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>ছবিটি লোড করা যায়নি — লিংকটি সরাসরি ইমেজ ফাইল কি না তা পরীক্ষা করুন।</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-theme-primary mt-1 flex items-center space-x-1">
                        <CheckCircle2 size={12} className="shrink-0" />
                        <span>ছবির প্রিভিউ সফলভাবে লোড হয়েছে।</span>
                      </p>
                    )
                  ) : (
                    <p className="text-[11px] text-theme-text-muted mt-1">
                      গুগল ড্রাইভ/ইমেজ হোস্টিং বা সরাসরি ইমেজের URL দিন (ফাঁকা রাখলেও চলবে)।
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Separate Permanent and Present Address with 'Same as Permanent Address' checkbox */}
            <div className="sm:col-span-2 space-y-3 pt-3 border-t border-theme-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-theme-text-primary">
                  ঠিকানা সংক্রান্ত তথ্য (Address Details)
                </span>
                
                <label className="inline-flex items-center space-x-2 text-xs font-medium text-theme-primary-soft-fg bg-theme-primary-soft hover:opacity-90 px-3 py-1.5 rounded-lg border border-theme-primary-border cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={!!formData.sameAsPermanentAddress}
                    onChange={handleSameAddressToggle}
                    className="w-4 h-4 rounded accent-theme-primary border-theme-border-strong focus:ring-theme-primary"
                  />
                  <span>স্থায়ী ঠিকানার অনুরূপ (Same as Permanent Address)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Permanent Address */}
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                    স্থায়ী ঠিকানা (Permanent Address) *
                  </label>
                  <textarea
                    required
                    rows={3}
                    name="permanentAddress"
                    value={formData.permanentAddress || ''}
                    onChange={handlePermanentAddressChange}
                    placeholder="গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা"
                    className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none"
                  />
                </div>

                {/* Present Address */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-theme-text-secondary">
                      বর্তমান ঠিকানা (Present Address) *
                    </label>
                    {formData.sameAsPermanentAddress && (
                      <span className="text-[10px] text-theme-primary-soft-fg bg-theme-primary-soft px-1.5 py-0.5 rounded border border-theme-primary-border">
                        স্থায়ী ঠিকানার সাথে সংযুক্ত
                      </span>
                    )}
                  </div>
                  <textarea
                    required
                    rows={3}
                    name="presentAddress"
                    value={formData.presentAddress || ''}
                    onChange={handlePresentAddressChange}
                    readOnly={formData.sameAsPermanentAddress}
                    placeholder="গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা"
                    className={`w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none placeholder:text-theme-text-muted ${
                      formData.sameAsPermanentAddress
                        ? 'bg-theme-surface-subtle border-theme-border text-theme-text-secondary cursor-not-allowed'
                        : 'bg-theme-surface border-theme-border-strong text-theme-text-primary'
                    }`}
                  />
                </div>
              </div>

              {/* Optional English Address Section with auto-transliteration */}
              <div className="p-3.5 bg-theme-surface-subtle border border-theme-border rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-theme-text-primary block">
                      ঠিকানা ইংরেজিতে (Address in English — ঐচ্ছিক)
                    </span>
                    <span className="text-[11px] text-theme-text-muted">
                      ফাঁকা রাখলেও বাংলা ঠিকানা থেকে রিপোর্ট ও প্রোফাইলে স্বয়ংক্রিয়ভাবে ইংরেজিতে দেখানো হবে
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoTransliterateAddress}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 min-h-[36px] bg-theme-info-soft text-theme-info border border-theme-info-border hover:opacity-90 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <Sparkles size={14} />
                    <span>বাংলা ঠিকানা থেকে ইংরেজি তৈরি করুন</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                      স্থায়ী ঠিকানা (Permanent Address — English)
                    </label>
                    <textarea
                      rows={2}
                      name="permanentAddressEn"
                      value={formData.permanentAddressEn || ''}
                      onChange={handlePermanentAddressEnChange}
                      placeholder="Vill, P.O, Upazila, Dist (in English)"
                      className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-info/25 focus:border-theme-info focus:outline-none font-sans"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-secondary mb-1">
                      বর্তমান ঠিকানা (Present Address — English)
                    </label>
                    <textarea
                      rows={2}
                      name="presentAddressEn"
                      value={formData.presentAddressEn || ''}
                      onChange={handlePresentAddressEnChange}
                      readOnly={formData.sameAsPermanentAddress}
                      placeholder="Vill, P.O, Upazila, Dist (in English)"
                      className={`w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-theme-info/25 focus:border-theme-info focus:outline-none placeholder:text-theme-text-muted font-sans ${
                        formData.sameAsPermanentAddress
                          ? 'bg-theme-surface-subtle border-theme-border text-theme-text-secondary cursor-not-allowed'
                          : 'bg-theme-surface border-theme-border-strong text-theme-text-primary'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Dropout & Education Information */}
        <div className="bg-theme-surface p-6 sm:p-7 rounded-2xl border border-theme-border shadow-xs space-y-5">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-theme-border">
            <GraduationCap className="text-theme-warning" size={20} />
            <h2 className="font-bold text-theme-text-primary text-base">৩. ড্রপআউট ও পূর্ববর্তী শিক্ষাগত তথ্য (Educational Background)</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">সর্বশেষ উত্তীর্ণ/পঠিত শ্রেণি *</label>
              <input
                required
                type="text"
                name="lastClassCompleted"
                value={formData.lastClassCompleted}
                onChange={handleChange}
                placeholder="e.g. ৭ম শ্রেণি (Class 7)"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">পূর্ববর্তী বিদ্যালয়ের নাম *</label>
              <input
                required
                type="text"
                name="previousSchoolName"
                value={formData.previousSchoolName}
                onChange={handleChange}
                placeholder="পূর্ববর্তী স্কুলের নাম"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">ঝরে পড়ার বছর (Year of Dropout) *</label>
              <input
                required
                type="text"
                name="yearOfDropout"
                value={formData.yearOfDropout}
                onChange={handleChange}
                placeholder="e.g. 2022"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-text-secondary mb-1">ঝরে পড়ার কারণ (Reason for Dropout) *</label>
              <input
                required
                type="text"
                name="reasonForDropout"
                value={formData.reasonForDropout}
                onChange={handleChange}
                placeholder="e.g. দারিদ্র্য / পারিবারিক অসচ্ছলতা / দূরবর্তী স্কুল"
                className="w-full px-3 py-2 bg-theme-surface border border-theme-border-strong text-theme-text-primary placeholder:text-theme-text-muted rounded-xl text-sm focus:ring-2 focus:ring-theme-primary/25 focus:border-theme-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        </fieldset>

        {/* Form Submission Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-start sm:justify-end gap-3 pt-4">
          <button
            type="button"
            disabled={saveRunner.phase === 'running' || saveRunner.phase === 'waiting'}
            onClick={handleReturn}
            className="min-h-[44px] px-5 py-2.5 border border-theme-border bg-theme-surface rounded-xl text-sm font-semibold text-theme-text-secondary hover:bg-theme-surface-hover transition cursor-pointer disabled:opacity-50 shrink-0"
          >
            {saveRunner.phase === 'success' ? 'তালিকায় ফিরে যান' : 'বাতিল'}
          </button>
          <ActionButton
            runner={saveRunner}
            idleLabel="সংরক্ষণ সম্পন্ন করুন"
            idleIcon={<Save size={18} />}
            popoverTitle="শিক্ষার্থী নিবন্ধনের ধাপ"
            onBeforeRun={validateBeforeSave}
            onAutoHide={handleReturn}
            className="w-full sm:w-auto sm:min-w-[230px]"
          />
        </div>
      </form>
    </div>
  );
};

export default TraineeForm;
