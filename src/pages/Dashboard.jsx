import UploadPanel from '../components/UploadPanel';
import ChatWindow from '../components/ChatWindow';
import './Dashboard.css';

const Dashboard = () => {
  return (
    <div className="dashboard-layout">
      <div className="dashboard-left">
        <UploadPanel />
      </div>
      <div className="dashboard-right">
        <ChatWindow />
      </div>
    </div>
  );
};

export default Dashboard;
