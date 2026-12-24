import AdminRichTextEditor from "../../components/editor/AdminRichTextEditor";
import { uploadPostImage } from "../../api/uploads";
import { useClub } from "../../context/ClubContext";

type SectionRichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function SectionRichTextEditor({
  value,
  onChange,
}: SectionRichTextEditorProps) {
  const { activeClub, hasCapability } = useClub();
  const clubId = activeClub?.id;
  const canUpload = hasCapability("posts.manage");

  const handleUploadImage = async (file: File) => {
    if (!clubId || !canUpload) {
      throw new Error("Chýba aktívny klub pre upload obrázka.");
    }

    const result = await uploadPostImage(clubId, file);
    return result.url;
  };

  return (
    <AdminRichTextEditor
      value={value}
      onChange={onChange}
      placeholder="Napíš obsah sekcie..."
      minHeight={260}
      imageAltText=""
      onUploadImage={canUpload ? handleUploadImage : undefined}
    />
  );
}
