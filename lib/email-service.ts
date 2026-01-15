import emailjs from '@emailjs/browser';

// CONFIGURATION
const SERVICE_ID = "service_9md7uwr";
const TEMPLATE_ID = "template_l3qp0wp";
const PUBLIC_KEY = "ZKRfIOrSTpiZjPvP4";

export interface EmailParams {
  to_email: string;
  to_name: string;
  status: string;
  subject: string;
  time: string;
  date: string;
}

export const sendStudentNotification = async (params: EmailParams) => {
  try {
    const templateParams = {
      // FIX: Changed 'to_email' to 'email' to match your screenshot settings
      email: params.to_email, 
      
      name: params.to_name,
      status: params.status,
      subject: params.subject,
      time: params.time,
      date: params.date,
      message: `You have been marked as ${params.status} for this class.`
    };

    const response = await emailjs.send(SERVICE_ID, TEMPLATE_ID, templateParams, PUBLIC_KEY);
    console.log(`✅ Email sent successfully to ${params.to_name}`);
    return { success: true, response };
  } catch (error) {
    console.error("❌ Failed to send email:", error);
    return { success: false, error };
  }
};